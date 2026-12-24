import { describe, expect, test } from 'vitest';
import { createBattle, type Battle, type BattleSetup, type Entry } from '../../src/game/core';
import { blowsOf, choreograph, crownOf, forceOf, hitOf, rushTime, swingFor, tierOf } from '../../src/game/battle/show/choreo';
import { forces, heats, ribbonsFor } from '../../src/game/battle/show/impact';
import { Drama } from '../../src/game/battle/show/drama';
import { Fighter } from '../../src/game/battle/show/fighter';
import type { Body } from '../../src/game/battle/show/flat';
import { type Perch, perches, type Station, stations } from '../../src/game/battle/show/spots';
import { actions } from '../../src/game/puppet/actions';
import { Player } from '../../src/game/puppet/player';
import { Skeleton } from '../../src/game/puppet/skeleton';
import type { SwordArt } from '../../src/game/puppet/types';
import type { Effects } from '../../src/game/stage/effects/effects';
import type { Stage } from '../../src/game/stage/stage';

type Move = Extract<Entry, { type: 'move' }>;
const setup = (seed: number): BattleSetup => ({ boss: 'crab', seed, seats: [{ hero: 'chidori', weapon: 'crab', cpu: true }, { hero: 'homura', cpu: true }, { hero: 'yukino', cpu: true }, { hero: 'yozuki', cpu: true }] });
/** 電腦自己打幾波，收集真的演出清單。 */
function moves(seed: number): Move[] {
  const battle: Battle = createBattle(setup(seed)), found: Move[] = [];
  for (let i = 0; i < 4000 && found.length < 60; i++) {
    for (const entry of battle.advance(50)) if (entry.type === 'move') found.push(entry);
    const { show } = battle.command({ kind: 'next' });
    for (const entry of show) if (entry.type === 'move') found.push(entry);
  }
  return found;
}

describe('揮劍配合規則時間', () => {
  const real = [3, 8, 21].flatMap(moves).map(entry => ({ entry, blows: blowsOf(entry) })).filter(({ blows }) => blows.length);

  test('每一刀都剛好在核心說的那一毫秒打中，中間沒有空檔', () => {
    expect(real.length).toBeGreaterThan(40);
    for (const { entry, blows } of real) for (const away of [true, false]) {
      const beats = choreograph(entry.at, blows, away);
      expect(beats[0]!.from).toBe(entry.at);
      beats.forEach((beat, i) => { expect(beat.to).toBeGreaterThanOrEqual(beat.from); if (i) expect(beat.from).toBeCloseTo(beats[i - 1]!.to, 6); });
      const hits = beats.filter(({ blow }) => blow !== undefined);
      expect(hits.map(({ to }) => to)).toEqual(blows.map(({ at }) => at));
      // 打中的時候，動作也剛好播到打中的那一格。
      hits.forEach(beat => { expect(beat.play).toBeDefined(); expect(beat.clock(1)).toBeCloseTo(hitOf(beat.play!), 6); });
    }
  });

  test('動作只會往前播，不會倒帶；揮下去之前一定看得到劍在動', () => {
    for (const { entry, blows } of real) for (const beat of choreograph(entry.at, blows, true)) {
      let last = -Infinity;
      for (let i = 0; i <= 40; i++) { const now = beat.clock(i / 40); expect(now).toBeGreaterThanOrEqual(last); last = now; }
    }
    for (let depth = 1; depth <= 12; depth++) { const { id, lead } = swingFor(depth); expect(actions.has(id)).toBe(true); expect(lead).toBeLessThanOrEqual(hitOf(id)); }
  });

  test('從遠處出招先衝上去，已經在首領面前就直接揮', () => {
    const blows = [{ at: 1138, depth: 1 }, { at: 1500, depth: 2 }];
    const [rush, swing] = choreograph(1000, blows, true);
    expect(rush).toMatchObject({ rush: true, from: 1000 });
    expect(rush!.to - rush!.from).toBeLessThanOrEqual(rushTime);
    expect(swing).toMatchObject({ blow: 0, to: 1138 });
    expect(choreograph(1000, blows, false).some(({ rush }) => rush)).toBe(false);
    // 沒有前置時間的一擊：來不及衝，直接出現在打中的那一格。
    expect(choreograph(1000, [{ at: 1000, depth: 4 }], true).map(({ to, blow }) => [to, blow])).toEqual([[1000, 0]]);
  });

  test('追擊比前一刀更重，主動技的那一刀不會被當成零連', () => {
    for (const { entry, blows } of real) entry.steps.forEach((step, i) => {
      const blow = blows.find(({ step }) => step === i);
      if (step.kind === 'hit') expect(blow).toMatchObject({ at: step.at + step.impact, depth: forceOf(step.depth) });
      if (step.kind === 'pursuit') expect(blow!.depth).toBeGreaterThanOrEqual(3);
    });
    expect(real.some(({ entry }) => entry.steps.some(({ kind }) => kind === 'pursuit'))).toBe(true);
    expect(forceOf(0)).toBeGreaterThanOrEqual(3);
  });
});

test('一連比一連更用力，三連是明顯的分水嶺；五連以上還在往上，八連是最高級', () => {
  const rising = ['reach', 'life', 'sparks', 'shards', 'star', 'cut', 'shake', 'knock', 'white'] as const;
  for (const key of rising) for (const tier of [2, 3, 4, 5] as const) expect(forces[tier][key], `${key} 第 ${tier} 級`).toBeGreaterThan(forces[(tier - 1) as 1][key]);
  expect(forces[2].push).toBe(0);
  expect(forces[3].push).toBeGreaterThan(0);
  expect(forces[3].shake).toBeGreaterThan(forces[2].shake * 2);
  for (const key of ['cut', 'push', 'shake', 'knock', 'sparks'] as const) for (const tier of [6, 7, 8] as const) expect(forces[tier][key], `${key} 第 ${tier} 級`).toBeGreaterThan(forces[(tier - 1) as 5][key]);
  expect(new Set([5, 6, 7, 8].map(tier => heats[tier as 5])).size).toBe(4);
  // 劍光和閃白到五連為止，再大人就看不到了。
  for (const tier of [6, 7, 8] as const) { expect(forces[tier].reach).toBe(forces[5].reach); expect(forces[tier].white).toBeLessThanOrEqual(forces[5].white); }
  expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 14].map(tierOf)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8, 8]);
});

test('隊友的劍光比玩家自己的小、層數少', () => {
  const sword = { light: ['#ffffff', '#8888ff', '#0000ff'], glow: '#88f' } as unknown as SwordArt;
  for (const tier of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
    const mine = ribbonsFor(tier, sword, true), other = ribbonsFor(tier, sword, false);
    expect(other).toHaveLength(1);
    expect(mine.length).toBeGreaterThanOrEqual(other.length);
    expect(Math.max(...other.map(({ reach }) => reach))).toBeLessThan(Math.max(...mine.map(({ reach }) => reach)));
  }
});

test('五連以上只有最後一下是收尾，用跳起來的重劈；追擊不算', () => {
  const chain = (n: number) => ({ type: 'move', at: 0, steps: [...Array.from({ length: n }, (_, i) => ({ kind: 'hit', at: i * 300, impact: 138, depth: i + 1 })), { kind: 'pursuit', at: n * 300 }] }) as unknown as Move;
  expect([3, 4, 5, 6, 8].map(n => crownOf(chain(n)))).toEqual([-1, -1, 4, 5, 7]);
  for (const n of [5, 6, 7, 8]) {
    const blows = blowsOf(chain(n));
    expect(blows.map(({ crown }) => !!crown)).toEqual([...Array.from({ length: n }, (_, i) => i === n - 1), false]);
    const beat = choreograph(0, blows, true).find(({ blow }) => blow === n - 1)!;
    expect(beat.play).toBe('heavy'); expect(beat.hop).toBeGreaterThan(1);
  }
  expect(blowsOf(chain(4)).some(({ crown }) => crown)).toBe(false);
});

describe('站位', () => {
  for (const crew of [1, 2, 3, 4]) for (let me = 0; me < crew; me++) test(`${crew} 人、操作第 ${me + 1} 席：不重疊，操作的那位最前面也最大`, () => {
    const homes = stations(crew, me), spots = perches(crew, me);
    expect(homes).toHaveLength(crew); expect(spots).toHaveLength(crew);
    homes.forEach((home, seat) => { if (seat === me) return; expect(home.z).toBeLessThan(homes[me]!.z); expect(home.tall).toBeLessThan(homes[me]!.tall); expect(home.across).toBeLessThan(homes[me]!.across); });
    for (let a = 0; a < crew; a++) for (let b = a + 1; b < crew; b++) {
      expect(Math.abs(homes[a]!.across - homes[b]!.across)).toBeGreaterThan(.06);
      // 一起衝上去也看得出誰是誰。
      expect(Math.hypot(spots[a]!.x - spots[b]!.x, spots[a]!.lift - spots[b]!.lift)).toBeGreaterThan(1);
    }
  });
});

test('追擊接得太急時不用跳劈，改用來得及揮完的下劈，命中時刻不變', () => {
  const beats = choreograph(0, [{ at: 165, depth: 5 }, { at: 360, depth: 5 }], false), blows = beats.filter(({ blow }) => blow !== undefined);
  expect(blows.map(({ to }) => to)).toEqual([165, 360]);
  expect(blows.map(({ play }) => play)).toEqual(['heavy', 'chop']);
  expect(blows[1]!.clock(1)).toBeCloseTo(hitOf('chop'));
});

describe('場上的一個人', () => {
  /** 只有動作和位置，不畫圖。 */
  const enter = (home: Station, perch: Perch) => {
    const player = new Player(new Skeleton({ at: [51, 1], turn: -53 })), log: string[] = [], art = { still: false, place() {} };
    const stage = { stand: () => art, across: (part: number) => part * 10, screen: () => [.5, .5, 0] } as unknown as Stage;
    const body = { player, standing: () => ({}), play: (id: string, options: object) => { log.push(id); player.play(id, options); }, follow() {}, draw() {}, edge: () => null } as unknown as Body;
    const fighter = new Fighter(stage, { now: 0 } as Effects, body, {} as SwordArt, home, perch);
    fighter.foe = 12; fighter.settle();
    let rule = 0;
    /** 規則時間和畫面時間一起走，傳回每一格在做什麼。 */
    const run = (ms: number) => { const seen: { rule: number; action: string; x: number }[] = []; for (const end = rule + ms; rule < end;) { rule += 5; fighter.update(rule, 5); seen.push({ rule, action: player.action, x: fighter.x }); } return seen; };
    return { fighter, log, run, now: () => rule };
  };
  const [lead, mate] = stations(4, 0) as [Station, Station], [front, side] = perches(4, 0) as [Perch, Perch];

  test('反擊、合力攻擊、架劍排在同一位身上：每一個都演，而且在各自的時刻到位', () => {
    const { fighter, log, run } = enter(lead, front);
    // 先排揮劍，首領出手時才知道要架劍，和真的對戰順序一樣。
    fighter.sweep(0, 220); fighter.sweep(0, 585);
    const early = run(300);
    fighter.guard(300, 945);
    const seen = [...early, ...run(900)], at = (rule: number) => seen.find(frame => frame.rule === rule)!.action;
    expect(log.slice(0, 3)).toEqual(['slash', 'slash', 'guard']);
    expect([at(220), at(585), at(945)]).toEqual(['slash', 'slash', 'guard']);
    expect(at(1200)).toBe('guard');
  });
  test('先架劍的命令來得早，揮劍還沒開始也不會被丟掉；擠在一起時照順序做', () => {
    const { fighter, log, run } = enter(lead, front);
    fighter.sweep(0, 220); fighter.guard(0, 300);
    const seen = run(300);
    expect(log.slice(0, 2)).toEqual(['slash', 'guard']);
    expect(seen.find(({ rule }) => rule === 220)!.action).toBe('slash');
    expect(seen.at(-1)!.action).toBe('guard');
  });
  const spot = (home: Station) => home.across * 10;
  test('倒下的人換站位：馬上到新位置，而且還是倒著', () => {
    const { fighter, run } = enter(lead, front);
    fighter.hurt(true); run(400);
    fighter.move(mate, side);
    expect([fighter.x, fighter.z]).toEqual([spot(mate), mate.z]);
    expect(run(900).every(({ x }) => x === spot(mate))).toBe(true);
    expect(fighter.body.player.action).toBe('fall');
    fighter.rise(); run(100);
    expect(fighter.x).toBe(spot(mate));
  });
  for (const act of ['guard', 'sweep'] as const) test(`${act === 'guard' ? '架劍' : '原地揮劍'}到一半換站位：動作做完，人也讓到新位置`, () => {
    const { fighter, run } = enter(lead, front);
    fighter[act](0, 300); run(200);
    fighter.move(mate, side);
    expect(run(100).at(-1)!.action).toBe(act === 'guard' ? 'guard' : 'slash');
    run(400);
    expect(fighter.x).toBeCloseTo(spot(mate), 5); expect(fighter.z).toBeCloseTo(mate.z, 5);
    run(1500);
    expect(fighter.body.player.action).toBe('idle');
  });
  test('跳回原位的途中換站位：從現在的地方接著走，不會瞬間移動', () => {
    const { fighter, run } = enter(lead, front);
    fighter.attack(0, [{ at: 140, depth: 1 }], { struck: () => fighter.retreat(0), look: () => [] });
    fighter.body.edge = () => ({ from: [0, 1], tip: [1, 1] });
    run(140); const before = run(200).at(-1)!.x;
    fighter.move(mate, side);
    const path = [before, ...run(500).map(({ x }) => x)];
    path.slice(1).forEach((x, i) => expect(Math.abs(x - path[i]!)).toBeLessThan(.25));
    expect(fighter.x).toBeCloseTo(spot(mate), 5);
  });
  test('正在首領面前打的人換站位：打完回到新位置', () => {
    const { fighter, run } = enter(lead, front);
    fighter.attack(0, [{ at: 140, depth: 1 }, { at: 450, depth: 2 }], { struck: n => { if (n) fighter.retreat(200); }, look: () => [] });
    fighter.body.edge = () => ({ from: [0, 1], tip: [1, 1] });
    run(200); fighter.move(mate, side);
    expect(run(250).at(-1)!.x).toBeGreaterThan(spot(lead));
    run(1200);
    expect(fighter.x).toBeCloseTo(spot(mate), 5); expect(fighter.z).toBeCloseTo(mate.z, 5);
  });
});

test('大場面的時間表照時間發生，寫的順序不影響', () => {
  const drama = new Drama(), seen: string[] = [], at = (name: string) => () => { seen.push(name); };
  drama.run({ name: 'finish', beats: [[0, at('一')], [300, at('三')], [200, at('二')]], bare: [0, 400], long: 400, end: at('完') });
  drama.advance(210);
  expect(seen).toEqual(['一', '二']);
  drama.advance(100);
  expect(seen).toEqual(['一', '二', '三']);
  drama.advance(100);
  expect(seen).toEqual(['一', '二', '三', '完']);
});
