// 教學戰的種子條件：開場手牌好不好教，以及各種打法打下去會怎樣。
// 只透過戰鬥核心下指令，和真正的戰鬥同一份規則。挑種子的腳本和守住條件的單元測試共用這一份。
import { legalPairs, mix } from './baseline-pilot.mjs';

/** 新玩家打第一戰的樣子：序章結束只有千鳥和焰華，兩人都是星岸旅劍、沒有被動，隊友是均衡風格，自動追擊開著。 */
export const newcomer = seed => ({
  boss: 'crab', seed, autoFollow: true,
  seats: [{ hero: 'chidori', weapon: 'basic', passive: null, style: 'balanced', cpu: false }, { hero: 'homura', weapon: 'basic', passive: null, style: 'balanced', cpu: true }],
});
export const cpuStyles = ['balanced', 'assault', 'guard', 'support'];
/** 亂點的人每個種子各打幾場。 */
export const mashers = 12;
/** 亂點的人也至少要撐到這一波才有人倒下。 */
export const lasts = 3;
const waveLimit = 20;
/** 還差幾張以內引導才會提護符，和 src/game/tutorial/tutor.ts 的 wardRoom 一樣。 */
const wardRoom = 3;

const cleared = steps => steps.reduce((sum, step) => sum + step.length, 0);
/** 現在能配的每一對：幾連、之後還有幾張在框外。 */
function choices({ cascade, swords }, setup, state, seat = 0) {
  const row = state.rows[seat];
  return legalPairs(row, setup.seats[seat], swords).map(indices => {
    const steps = cascade(row.cards, ...indices);
    return { indices, chain: steps.length, outside: Math.max(0, row.cards.length - cleared(steps) - row.defense) };
  });
}
// 和戰鬥畫面的提示同一個順序：連數最高，同樣連數選框外最少的，再同分選前面的。
const best = pairs => pairs.reduce((top, pair) => !top || pair.chain * 100 - pair.outside > top.chain * 100 - top.outside ? pair : top, null);

/** 守住那一課指的那一對，和 src/game/tutorial/coach.ts 同一個挑法：一樣的兩張也剩得一樣少就指它。 */
function plain(pairs, cards) {
  const top = best(pairs), alike = best(pairs.filter(({ indices: [a, b] }) => cards[a] === cards[b]));
  return alike && alike.outside <= top.outside ? alike : top;
}

/**
 * 開場手牌好不好教。lead 是要教的那一對，next 是打完之後最好的一對。
 * 除了連數，還看：兩張在同一排、不在頭尾、中間隔得不遠、整局沒有更高的連數，第二對打完就守住。
 */
export function firstHand(core, catalog, setup) {
  const battle = core.createBattle(setup), state = battle.state(), { cards } = state.rows[0], per = Math.ceil(cards.length / 2);
  const pairs = choices(catalog, setup, state), lead = best(pairs);
  if (!lead || lead.chain < 4) return null;
  const [a, b] = lead.indices, column = index => index % per;
  const sameRow = Math.floor(a / per) === Math.floor(b / per), inner = [a, b].every(index => column(index) > 0 && column(index) < per - 1);
  battle.command({ kind: 'pair', seat: 0, indices: lead.indices });
  while (battle.state().busySeats.includes(0)) battle.advance();
  const after = battle.state(), more = after.rows[0].state === 'free' ? choices(catalog, setup, after) : [], row = after.rows[0].cards, next = more.length ? plain(more, row) : null;
  return {
    lead: lead.indices, chain: lead.chain, sameRow, inner, span: b - a,
    /** 另外還有幾對也打得出一樣多連。越少越不會猶豫。 */
    ties: pairs.filter(pair => pair.chain === lead.chain).length - 1,
    /** 選了第一張之後亮起來的牌裡，只有一張是最高的。 */
    clear: pairs.filter(pair => pair.indices.some(index => index === a) && pair.chain === lead.chain).length === 1,
    /** 打完這一對還有幾張在框外。 */
    outside: lead.outside,
    /** 開場隨便配一對平均幾連。 */
    average: pairs.reduce((sum, pair) => sum + pair.chain, 0) / pairs.length,
    next: next && {
      indices: next.indices, chain: next.chain, outside: next.outside,
      /** 第二對也是一樣的兩張。剛教完「點一樣的」，還不能拿「千鳥的雷配任何牌」混淆新玩家。 */
      alike: row[next.indices[0]] === row[next.indices[1]],
    },
  };
}

/** 打法可以回 { kind: 'think', for: 毫秒 }，代表還在想，時間照走。 */
/** 打完一場，傳回勝負、最低血量，以及第幾波遇到什麼。player 是 1P 的打法，null 是交給電腦。 */
export function play(core, catalog, setup, player) {
  // 戰鬥畫面一律開著 freeControl，玩家才接手、也才幫得了電腦隊友。
  const battle = core.createBattle({ ...setup, freeControl: true }), met = {}, health = [];
  const meet = name => { met[name] ??= battle.state().wave; };
  // 援護不管是誰求的，真的斬下去才算遇到。
  const heard = show => { for (const entry of show) { if (entry.act === 'aid') meet('aid'); for (const step of entry.steps ?? []) if (step.kind === 'evolve') meet('evolve'); } };
  for (let turns = 0; turns < 20_000; turns++) {
    // 輪不到玩家的時候直接往下推，不必整理戰況，跑起來快很多。
    const why = player ? battle.refusal({ kind: 'pair', seat: 0, indices: [] }) : 'stopped';
    if (battle.nextIn !== null && ['busy', 'stopped', 'settling'].includes(why) && !(player && battle.options(1).aid === null)) {
      heard(battle.advance());
      continue;
    }
    const state = battle.state();
    if (state.phase === 'end') {
      health.push(Math.min(...state.rows.map(row => row.health)));
      const fallen = state.rows.some(row => !row.health);
      if (!state.boss || fallen || state.wave >= waveLimit) return { won: !state.boss && !fallen, fallen, wave: state.wave, low: Math.min(...health), health, met };
      heard(battle.command({ kind: 'next' }).show);
      continue;
    }
    const command = player && player({ battle, state, meet });
    if (command?.kind === 'think') heard(battle.advance(Math.min(command.for, battle.nextIn)));
    else if (command) {
      const { accepted, show } = battle.command(command);
      if (!accepted) throw Error('教學戰代打下了不能用的指令：' + JSON.stringify(command));
      heard(show);
    } else if (battle.nextIn === null) throw Error('教學戰代打卡住了，種子 ' + setup.seed);
    else heard(battle.advance());
  }
  throw Error('教學戰打不完，種子 ' + setup.seed);
}

/** 斬哪一張消得最多。 */
const cutBest = (catalog, cards) => { const sizes = cards.map((_, i) => cleared(catalog.cascade(cards, i))); return [sizes.indexOf(Math.max(...sizes))]; };
/** 引導會指的那一對。 */
const shown = (catalog, setup, state) => { const pairs = choices(catalog, setup, state), row = state.rows[0]; return (state.wave === 1 && row.pairs === 1 ? plain(pairs, row.cards) : best(pairs)).indices; };

/**
 * 照引導打的新玩家：每次配提示的那一對，技能亮了就按，守不住先用護符，再請隊友援護。
 * patient 是慢慢看的人，等隊友都打完才動手。
 */
export const learner = (catalog, setup, patient) => ({ battle, state, meet }) => {
  if (state.busySeats.includes(0) || patient && battle.nextIn !== null) return null;
  const { active, ward, aid, pair, finish, settle } = battle.options(0), row = state.rows[0], over = row.cards.length - row.defense;
  if (active === null) { meet('charge'); return { kind: 'active', seat: 0 }; }
  if (pair === null) return { kind: 'pair', seat: 0, indices: shown(catalog, setup, state) };
  if (ward === null && over > 0) { meet('ward'); return { kind: 'ward', seat: 0 }; }
  if (aid === null) return { kind: 'aid', seat: 0, indices: cutBest(catalog, row.cards) };
  return finish === null ? { kind: 'finish', seat: 0 } : settle === null ? { kind: 'settle', seat: 0 } : null;
};

/** 新玩家最久想多久（毫秒）：每波第一手要看新的牌，之後接著打快得多，但偶爾也會停下來。 */
const ponder = { first: 3500, next: 1800 };

/**
 * 隨性的新玩家：配對照提示，其他看心情。技能可能配對前按、配對後按，第一次教過之後也常忘記；
 * 護符引導提到（還差 wardRoom 張以內）才用，差更多時想不想得到不一定；援護常照引導拿去幫焰華。
 * strict 是只做引導教過的事、教過就不再用的人。
 */
export const casual = (catalog, setup, roll, strict = false, slip = 0) => {
  let turn = 0, skilled = false, tried = '', due = null;
  const chance = () => mix(setup.seed + 7, roll, turn++), mood = strict ? .4 : chance(), helps = strict || chance() < .6;
  return ({ battle, state, meet }) => {
    // 引導說「快點我！幫我斬一張！」就真的會幫，自己的招還在播也一樣。整場唯一一次援護就用掉了。
    if (helps && battle.options(1).aid === null) return { kind: 'aid', seat: 1, indices: cutBest(catalog, state.rows[1].cards) };
    if (state.busySeats.includes(0)) return null;
    // 輪到自己之後要想一下才動手，隊友和首領不會等。
    if (battle.nextIn !== null) {
      due ??= battle.time + (state.rows[0].pairs === 2 ? chance() ** 1.5 * ponder.first : chance() ** 2 * ponder.next);
      if (battle.time < due) return { kind: 'think', for: due - battle.time };
    }
    due = null;
    const { active, ward, aid, pair, finish, settle } = battle.options(0), row = state.rows[0], over = row.cards.length - row.defense;
    const step = state.wave + '/' + row.pairs, fresh = tried !== step;
    if (active === null && fresh) {
      tried = step;
      if (chance() < (skilled ? strict ? 0 : .4 : strict ? 1 : .6)) { skilled = true; meet('charge'); return { kind: 'active', seat: 0 }; }
    }
    if (pair === null) {
      // 點錯或自己想選別對：從能配的裡面隨便挑一對。
      const others = chance() < slip ? choices(catalog, setup, state) : [];
      return { kind: 'pair', seat: 0, indices: others.length ? others[Math.floor(chance() * others.length)].indices : shown(catalog, setup, state) };
    }
    if (ward === null && over > 0 && (over <= wardRoom || mood < .3)) { meet('ward'); return { kind: 'ward', seat: 0 }; }
    if (aid === null && mood > .5) return { kind: 'aid', seat: 0, indices: cutBest(catalog, row.cards) };
    return finish === null ? { kind: 'finish', seat: 0 } : settle === null ? { kind: 'settle', seat: 0 } : null;
  };
};

/** 照引導打，但每次動手的快慢不一樣。wait 是還要再等一下的機率，隊友的先後會跟著變。 */
export const hesitant = (catalog, setup, roll, wait) => {
  const act = learner(catalog, setup, false);
  let turn = 0;
  return view => view.battle.nextIn !== null && mix(setup.seed, roll, turn++) < wait ? null : act(view);
};

/** 完全不看提示亂點的人：隨便配一對能配的牌，不用技能、護符、援護，沒牌可配就收招。 */
export const masher = (catalog, setup, roll) => {
  let turn = 0;
  return ({ battle, state }) => {
    if (state.busySeats.includes(0)) return null;
    const { pair, finish, settle } = battle.options(0), pairs = pair === null ? choices(catalog, setup, state) : [];
    if (pairs.length) return { kind: 'pair', seat: 0, indices: pairs[Math.floor(mix(setup.seed, roll, turn++) * pairs.length)].indices };
    return finish === null ? { kind: 'finish', seat: 0 } : settle === null ? { kind: 'settle', seat: 0 } : null;
  };
};

/** 一個種子的全部數據。開場不好教的直接淘汰，不往下打。 */
export function judge(core, catalog, seed) {
  const setup = newcomer(seed), hand = firstHand(core, catalog, setup);
  if (!hand || !hand.sameRow || !hand.inner || !hand.clear || !hand.next || hand.next.outside || !hand.next.alike) return null;
  // 由快到慢，一項沒過就不往下打。
  const mashed = [];
  for (let roll = 0; roll < mashers; roll++) {
    const game = play(core, catalog, setup, masher(catalog, setup, roll));
    if (game.fallen && game.wave < lasts) return null;
    mashed.push(game);
  }
  const every = (list, run) => { const games = []; for (const item of list) { const game = run(item); if (!game.won) return null; games.push(game); } return games; };
  const learners = every([false, true], patient => play(core, catalog, setup, learner(catalog, setup, patient)));
  const styled = learners && every(cpuStyles, style => play(core, catalog, { ...setup, seats: setup.seats.map(seat => ({ ...seat, style, cpu: true })) }, null));
  // 主將用這個風格，隊友照預設的均衡：設定裡的自動戰鬥就是這樣打。
  const led = styled && every(cpuStyles, style => play(core, catalog, { ...setup, seats: setup.seats.map((seat, i) => ({ ...seat, style: i ? seat.style : style, cpu: true })) }, null));
  if (!led) return null;
  return { seed, hand, styled, led, learners, mashed };
}

/** 亂點的人撐到第幾波：最早倒下的一場與平均。打贏的算撐到最後。 */
export const endurance = mashed => {
  const waves = mashed.map(game => game.won ? waveLimit : game.wave);
  return { earliest: Math.min(...waves), average: mashed.reduce((sum, game) => sum + game.wave, 0) / mashed.length, wins: mashed.filter(game => game.won).length };
};
/** 引導教得到的四件事，照引導打時最晚第幾波遇到。沒遇到是 Infinity。 */
export const lessons = ['charge', 'ward', 'aid', 'evolve'];
export const latest = learners => Object.fromEntries(lessons.map(name => [name, Math.max(...learners.map(game => game.met[name] ?? Infinity))]));
