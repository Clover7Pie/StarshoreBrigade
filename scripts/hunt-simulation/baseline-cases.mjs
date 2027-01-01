import { tally } from './baseline-format.mjs';
import { createPilot, mix } from './baseline-pilot.mjs';

// 基準要錄哪些局。全部用「完整演出」：電腦席位等動畫播完才想下一步，節奏不同勝負就會不同。
export const effects = 'full';
const crews = [1, 2, 3, 4];
const pick = (list, n) => list[n % list.length];

function* automatic({ bosses, catalog }) {
  const { heroIds, passiveIds } = catalog, swords = Object.keys(catalog.swords);
  for (const boss of bosses) for (const crew of crews) for (let seed = 1; seed <= 10; seed++) {
    // 角色依種子輪替，單人局也會輪到每一位。
    const team = Array.from({ length: crew }, (_, i) => ({ hero: pick(heroIds, i + seed) }));
    yield { group: 'matrix', boss, crew, seed, team };
  }
  // 11 把劍與 10 種被動的個數互質，依序往下排就會湊齊所有組合。
  let seat = 0;
  for (const seed of [101, 102]) for (const boss of bosses) for (const crew of crews) {
    const team = Array.from({ length: crew }, () => {
      const n = seat++;
      return { hero: pick(heroIds, n + Math.floor(n / 4)), weapon: pick(swords, n), passive: pick(passiveIds, n) };
    });
    yield { group: 'loadouts', boss, crew, seed, team };
  }
  const styles = Object.keys(catalog.cpuStyles);
  // 均衡風格已由 matrix 涵蓋。
  for (const [k, style] of styles.entries()) if (style !== 'balanced') for (const [b, boss] of bosses.entries()) for (const crew of crews) {
    const team = Array.from({ length: crew }, (_, i) => ({ hero: pick(heroIds, i + b + k), style }));
    yield { group: 'styles', name: style, boss, crew, seed: 201 + k, team };
  }
  for (const [b, boss] of bosses.entries()) {
    const team = heroIds.map((hero, i) => ({ hero, style: pick(styles, i + b) }));
    yield { group: 'styles', name: 'mixed', boss, crew: 4, seed: 211, team };
  }
}

const count = (result, ...kinds) => result.commands.filter(command => kinds.includes(command.kind)).length;
const settled = (result, wave) => result.waves.filter(item => item.event === 'settled' && item.wave === wave);
const fallen = snapshot => snapshot.rows.some(row => row.health === 0);

// 繼續配對之後，同一席同一波真的打出第二對。
const keptPairs = result => result.commands.filter((command, i) => command.kind === 'continue' &&
  result.commands.slice(i + 1).find(next => next.seat === command.seat && next.wave === command.wave)?.kind === 'pair').length;
// 重試後打出不同的結果，才看得出波初狀態有沒有還原。
const changedRetries = result => result.options.retryWaves.filter(wave => {
  const [before, after] = settled(result, wave);
  return after && JSON.stringify(before.rows) !== JSON.stringify(after.rows);
}).length;
const rescued = result => result.options.retryWaves.some(wave => {
  const [before, after] = settled(result, wave);
  return after && fallen(before) && !fallen(after);
});

// 劍與被動依序輪替。每一批情境各數各的，增加情境才不會改到前面已經錄好的編成。
function seating({ heroIds, passiveIds, swords }) {
  const weapons = Object.keys(swords);
  let n = 0;
  return (crew, seed, everyone) => Array.from({ length: crew }, (_, i) => {
    n++;
    return { hero: pick(heroIds, i + seed), weapon: pick(weapons, n), passive: pick(passiveIds, n),
      control: everyone || i === seed % crew ? 'manual' : 'cpu' };
  });
}

function* manual({ bosses, catalog }) {
  const seats = seating(catalog);
  const waves = [1, 2, 3, 4, 5, 6, 7, 8];
  for (const boss of bosses) for (const crew of crews) {
    for (const [k, name] of ['solo', 'team'].entries()) {
      yield { group: 'manual', name, boss, crew, first: 301 + k * 100, team: seed => seats(crew, seed, k === 1),
        accept: result => count(result, 'active') > 0 && count(result, 'pair') > 1 };
    }
    if (crew > 1) {
      yield { group: 'aid', boss, crew, first: 501, team: seed => seats(crew, seed, seed % 2 === 0),
        accept: result => count(result, 'aid') > 0 };
    }
    yield { group: 'continue', boss, crew, first: 601, team: seed => seats(crew, seed, seed % 2 === 0),
      autoFollow: false, keepPairing: true, accept: result => keptPairs(result) > 1 };
  }
  for (const [b, boss] of bosses.entries()) {
    const crew = pick(crews, b);
    yield { group: 'retry', name: 'cpu', boss, crew, first: 701, team: seed => seats(crew, seed).map(seat => ({ ...seat, control: 'cpu' })),
      retryWaves: waves, accept: () => true };
    yield { group: 'retry', name: 'changed', boss, crew, first: 801, team: seed => seats(crew, seed, true),
      retryWaves: waves, accept: result => changedRetries(result) > 1 };
    // 有人倒下後重試，改打法讓全隊活下來。
    yield { group: 'retry', name: 'rescued', boss, crew: 2 + b % 3, first: 901, team: seed => seats(2 + b % 3, seed, true),
      retryWaves: waves, accept: rescued };
  }
}

// 不該成立的指令、戰鬥中換手，以及沒有可配的牌時收招。
function* judged({ bosses, catalog }) {
  const seats = seating(catalog);
  for (const [b, boss] of bosses.entries()) for (const crew of crews) {
    // 一半的局有電腦席位，試著替它們下指令。
    const everyone = crew === 1 || (b + crew) % 2 === 0;
    yield { group: 'reject', boss, crew, first: 1001, team: seed => seats(crew, seed, everyone), autoFollow: b % 3 > 0,
      probing: true, accept: (result, times) => times('試錯 條件不符 拒絕') > 5 && times('試錯 正在出招 拒絕') > 0 &&
        (everyone || times('試錯 電腦席位 拒絕') > 0) &&
        result.events.every(event => event.type !== 'probe' || !event.accepted) && !times('試錯 戰況改變') };
  }
  // 1P 不能換手，其他席位從電腦或手動開始，戰鬥中再換。
  const drivers = (crew, seed, mates) => seats(crew, seed).map((seat, i) => ({ ...seat, control: i ? mates : 'manual' }));
  for (const [b, boss] of bosses.entries()) {
    const size = k => 2 + (b + k) % 3;
    yield { group: 'handover', name: 'takeover', boss, crew: size(0), first: 1101, team: seed => drivers(size(0), seed, 'cpu'),
      swapping: true, accept: (_, times) => times('換手 之後由玩家出招') > 0 };
    yield { group: 'handover', name: 'delegate', boss, crew: size(1), first: 1201, team: seed => drivers(size(1), seed, 'manual'),
      swapping: true, accept: (_, times) => times('換手 之後由電腦出招') > 0 };
    yield { group: 'handover', name: 'swing', boss, crew: size(2), first: 1301, team: seed => drivers(size(2), seed, 'cpu'),
      swapping: true, retryWaves: [1, 2], accept: (_, times) => times('換手 同一席來回') > 0 };
    // 開場就有 16 充能，充滿後不放主動技，配到沒有牌可配時才會等玩家收招。
    yield { group: 'stranded', boss, crew: 3, first: 1401, saving: true,
      team: seed => seats(3, seed, true).map(seat => ({ ...seat, passive: 'thunder' })),
      accept: (_, times) => times('無牌可配時手動收招') > 0 };
  }
}

const idOf = ({ group, name, boss, crew }, seed) => [group, name, boss, crew + 'p', seed].filter(Boolean).join('/');

// 規則改過後，原本會倒下的人活到下一波，寫定的指令就不夠用。用當初同一種自動操作從頭重打一次，換成新的指令。
export async function redraft(sim, { id, input }) {
  const group = id.split('/')[0], { actions, ...rest } = input;
  const pilot = createPilot({ ...rest, seed: mix(input.seed, group), catalog: sim.catalog,
    keepPairing: group === 'continue', saving: group === 'stranded', probing: group === 'reject', swapping: group === 'handover' });
  const drafted = await sim.run(rest, { events: true, pilot }), scripted = { ...rest, actions: drafted.commands };
  const replay = await sim.run(scripted, { events: true });
  if (drafted.status === 'stuck' || JSON.stringify(replay.events) !== JSON.stringify(drafted.events)) throw Error('重打後仍對不上　' + id);
  return { id, input: scripted };
}

// 手動席位的指令由 pilot 對著凍結版戰鬥試打，挑出真的觸發該情境、而且照寫定的指令重跑仍完全相同的局。
export async function createCases(sim) {
  const cases = [];
  for (const { group, name, boss, crew, seed, team } of automatic(sim)) {
    cases.push({ id: idOf({ group, name, boss, crew }, seed), input: { boss, seed, team, effects } });
  }
  for (const plan of [...manual(sim), ...judged(sim)]) {
    let found;
    for (let seed = plan.first; !found && seed < plan.first + 100; seed++) {
      const { boss, autoFollow = true, retryWaves = [], keepPairing, saving, probing, swapping } = plan;
      const input = { boss, seed, team: plan.team(seed), autoFollow, retryWaves, effects };
      const pilot = createPilot({ ...input, seed: mix(seed, plan.group), catalog: sim.catalog, keepPairing, saving, probing, swapping });
      const drafted = await sim.run(input, { events: true, pilot });
      const counts = tally(drafted, sim.catalog);
      if (drafted.status === 'stuck' || !plan.accept(drafted, key => counts[key] ?? 0)) continue;
      const scripted = { ...input, actions: drafted.commands };
      const replay = await sim.run(scripted, { events: true });
      if (JSON.stringify(replay.events) === JSON.stringify(drafted.events)) found = { id: idOf(plan, seed), input: scripted };
    }
    if (!found) throw Error('找不到能觸發的局　' + idOf(plan, plan.first));
    cases.push(found);
  }
  return cases;
}
