import { readFileSync } from 'node:fs';
import { BufferGeometry, Group, Mesh, ShaderMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, resumeBattle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { battleIds, battleOf, skyAfter } from '../../src/game/bosses/battle';
import { skies } from '../../src/game/bosses/eclipse/battle';
import eclipse from '../../src/game/bosses/eclipse';
import { floor } from '../../src/game/bosses/eclipse/wolf';
import { Boss } from '../../src/game/bosses/boss';
import { BossPlayer } from '../../src/game/bosses/player';
import { BossSkeleton } from '../../src/game/bosses/skeleton';
import { heroes, heroIds, type Hero } from '../../src/hunt/heroes';
import { bossHealth } from '../../src/game/battle/facts';
import { Drama } from '../../src/game/battle/show/drama';
import { Beast } from '../../src/game/battle/show/foe';
import type { Stage } from '../../src/game/stage/stage';
import { finish, type Troupe } from '../../src/game/battle/show/scenes';
import { raised, skyTold } from '../../src/game/battle/show/weather';
import afterEclipse from '../../src/game/story/scripts/after-eclipse';
import { type BossId, elements } from '../../src/hunt/roster';
import { eclipseBattle } from '../../src/hunt/bosses/eclipse/battle';

const { mechanic, strikes, set, pace, voice } = battleOf('eclipse');
const setup: BattleSetup = { boss: 'eclipse', seed: 5, freeControl: true, seats: heroIds.slice(0, 2).map(hero => ({ hero, cpu: false })) };
/** 從第幾波、第幾階開始。 */
const at = (wave: number, form = 0): BattleState => {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: { start: { wave: number; progress: { boss: number } } } };
  data.start.wave = wave; if (form) data.start.progress.boss = bossHealth('eclipse', 2).gates[form - 1]!;
  return resumeBattle(seal(data)).battle!.state();
};

describe('天象', () => {
  it('橫條寫的這一波、下一波屬性和規則真的加成的一樣，四階都對', () => {
    for (let form = 0; form < 4; form++) for (const wave of [1, 2, 3, 4]) {
      const state = at(wave, form), [now, next] = skies(state); expect(state.attack.form).toBe(form);
      const real = (wave: number) => eclipseBattle.bonus!({ wave, form } as never, undefined as never, undefined as never).elements!.map((rate, color) => [rate, color] as const).filter(([rate]) => rate);
      expect(now!.colors.map(color => [now!.percent, color])).toEqual(real(wave)); expect(next!.colors).toEqual(real(wave + 1).map(([, color]) => color));
      expect(mechanic!.weather!(state)).toEqual({ now, next }); expect([now!.tone, next!.tone]).toEqual(wave % 2 ? ['sun', 'moon'] : ['moon', 'sun']);
      for (const { icon, light } of [now!, next!]) for (const id of [icon, light]) expect(assets.get(id), id).toBeTruthy();
      // 按住才看得到幾 %，和規則相同
      expect(skyTold('eclipse', { now: now!, next: next! })).toEqual({ name: now!.name, what: `${now!.colors.map(color => elements[color] + '牌').join('、')}傷害多 ${now!.percent}%。下一波${next!.name}，換${next!.colors.map(color => elements[color] + '牌').join('、')}` });
    }
  });
  it('單數波天上是日蝕、雙數波是月蝕；打贏之後太陽回來', () => {
    expect([1, 2, 3, 4].map(wave => mechanic!.sky!(at(wave)))).toEqual([0, 1, 0, 1]);
    expect(mechanic!.sky!({ ...at(2), boss: 0 })).toBe(0); expect(mechanic!.weather!({ ...at(2), boss: 0 })).toBeNull();
  });
  it('只有魔狼會換天象', () => { for (const boss of ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon'] as const) expect([battleOf(boss).mechanic?.sky, battleOf(boss).mechanic?.weather], boss).toEqual([undefined, undefined]); });
  it('消掉加強的牌才寫「威力↑」', () => {
    const sky = skies(at(1))[0]!, hand = [0, 1, 2, 3, 4].map((color, id) => ({ id, color }));
    expect(hand.filter(card => raised(sky, hand, hand.filter(one => one !== card))).map(({ color }) => color)).toEqual(sky.colors); expect(raised(sky, hand, hand)).toBe(false); expect(raised(undefined, hand, [])).toBe(false);
  });
});

it('夥伴的提醒：各種狀況第一次出現都有人說，四個人都有自己的說法，一句 16 字內', () => {
  const { tips } = mechanic!, said = (state: BattleState, hero: Hero = 'chidori') => tips!.filter(tip => tip.when(state, 0, hero)).map(({ id }) => id);
  expect(said(at(1))).toEqual(['sun']); expect(said(at(2))).toEqual(['moon']);
  // 「留到下一波」：充能滿了，而且這一波沒加強她的屬性、下一波才有。和規則的 holdSkill 同一邊；已經輪到她就不說。
  for (const wave of [1, 2, 3, 4]) for (const hero of heroIds as readonly Hero[]) {
    const full = at(wave), { element } = heroes[hero]; full.rows[0]!.charge = 20; const now = skies(full)[0]!.colors.includes(element);
    expect(said(full, hero).includes('keep'), `${wave} ${hero}`).toBe(!now); expect(eclipseBattle.holdSkill!({ wave, form: 0 } as never, element)).toBe(!now);
    full.rows[0]!.charge = 0; expect(said(full, hero)).not.toContain('keep');
  }
  const last = at(1, 3); last.rows[0]!.hand[0]!.color = 4; expect(said(last)).toContain('eclipse-card'); last.rows[0]!.hand.forEach(card => { card.color = 0; }); expect(said(last)).not.toContain('eclipse-card');
  for (const { say } of tips!) for (const hero of heroIds as readonly Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length, say[hero]).toBeLessThanOrEqual(16); }
});

it('三次狼嚎各不相同；大場面的時刻一個接一個', () => {
  const cries = [1, 2, 3].map(to => JSON.stringify(voice!.evolve!(to))); expect(new Set([...cries, JSON.stringify(voice!.last!.notes)]).size).toBe(4);
  const { enter, evolve, defeat } = pace!, rising = (list: number[]) => expect(list).toEqual([...list].sort((a, b) => a - b));
  rising([enter!.land, enter!.roar, enter!.done, enter!.over]); rising([evolve!.burst, evolve!.done]); rising([defeat!.core, defeat!.land, defeat!.calm, defeat!.fly, defeat!.home, defeat!.over]);
  // 蓄力超過 1 秒玩家會覺得在等。
  for (const { action, wind } of Object.values(strikes)) { expect(wind).toBeLessThan(1000); expect(eclipse.actions[action]).toBeDefined(); }
});

/** 什麼都不做的舞台。 */
const nothing: unknown = new Proxy(() => {}, { get: (_, name) => name === Symbol.iterator ? function* () { yield 0; yield 0; yield 0; } : name === Symbol.toPrimitive ? () => 0 : nothing, apply: () => nothing });
const party = (more: object, news: object = {}) => {
  const fighter = new Proxy({}, { get: (_, name) => name === 'chest' ? [0, 1, 0] : name === 'x' ? 0 : () => {} });
  return { stage: nothing, effects: nothing, titles: nothing, foe: new Proxy({}, { get: (_, name) => name === 'beats' ? pace : name === 'where' ? () => [0, 1, 0] : name === 'x' || name === 'z' ? 0 : name === 'gem' ? true : () => {} }), fighters: [fighter], lead: () => fighter, name: '', forms: [], gem: nothing, calmSky: () => 0, news: { noise() {}, evolved() {}, beaten() {}, won() {}, formed() {}, ...news }, ...more } as unknown as Troupe;
};
const blow = { contact: { x: 0, y: 0, z: 0, angle: 0 }, sword: { light: ['', '', ''] }, points: 1 } as never;

it('打倒後黑日還在，和接著演的戰後對話同一個天空；結局看過再打贏就是正常的太陽。其他首領都回到平靜', () => {
  expect(afterEclipse.place.phase).toBe(skyAfter('eclipse', false)); expect(skyAfter('eclipse', false)).toBe(2); expect(skyAfter('eclipse', true)).toBe(0);
  for (const boss of battleIds()) if (boss !== 'eclipse') expect(skyAfter(boss as BossId, false), boss).toBe(0);
  for (const calm of [false, true]) for (const skip of [false, true]) for (const sky of [2, 0]) {
    const seen: number[] = [], drama = new Drama(), stage = new Proxy({}, { get: (_, name) => name === 'calm' ? calm : name === 'phase' ? (to: number) => seen.push(to) : nothing });
    drama.run(finish(party({ stage, calmSky: () => sky }), blow));
    if (skip) drama.skip(); else for (let ms = 0; ms < 20_000; ms += 50) drama.advance(50);
    expect(seen, `簡化 ${calm} 跳過 ${skip}`).toEqual([sky]);
  }
});

it('最後一聲狼嚎等演到那一刻才響；跳過、或讀到已經打完的戰況都不會響', () => {
  const play = (until: number) => {
    const heard: number[] = [], drama = new Drama();
    drama.run(finish(party({ lament: voice!.last!.at }, { lament: () => heard.push(drama.past) }), blow));
    for (let ms = 0; ms < until; ms += 50) drama.advance(50);
    if (drama.playing) drama.skip();
    return heard;
  };
  expect(play(0)).toEqual([]); expect(play(1200)).toEqual([]);
  const [when, ...more] = play(20_000); expect(more).toEqual([]); expect(when).toBeGreaterThan(voice!.last!.at); expect(when).toBeLessThan(voice!.last!.at + 1200);
  expect(voice!.last!.notes.every(({ delay = 0 }) => !delay)).toBe(true);
});

it('閃白直接換：黑日、爆炸雲不會先經過灰色；爆炸和煙的底不伸到地面以下', () => {
  const layout = JSON.parse(readFileSync('src/assets/bosses/eclipse-show/layout.json', 'utf8')) as { arts: Record<string, { size: [number, number] }> };
  const value = (keys: readonly (readonly [number, number, ...unknown[]])[] | undefined, t: number, rest: number) => { if (!keys) return rest; const i = keys.findIndex(([at]) => at >= t); if (i <= 0) return (i < 0 ? keys.at(-1)! : keys[0]!)[1]; const [a, from] = keys[i - 1]!, [b, to] = keys[i]!; return from + (to - from) * (t - a) / (b - a); };
  let checked = 0;
  for (const [name, { effects = [] }] of Object.entries(eclipse.actions)) for (const { art, at: spot, on, seconds, keys } of effects) {
    if (art !== 'blast' && art !== 'smoke' && art !== 'orb' && art !== 'twin') continue;
    const { white = [] } = keys ?? {};
    white.forEach(([t, v], i) => { const before = white[i - 1]; if (before && before[1] !== v) expect(t - before[0], `${name} ${art}`).toBeLessThan(.002); });
    if (art !== 'blast' && art !== 'smoke' || on) continue;
    checked++; const [wide, tall] = layout.arts[art]!.size;
    for (const [t] of keys!.s!) { const turn = value(keys!.r, t, 0) * Math.PI / 180; expect(spot[1] + value(keys!.y, t, 0) + value(keys!.s, t, 1) * Math.hypot(wide / 2 * Math.sin(turn), tall / 2 * Math.cos(turn)), `${name} ${art} ${t}`).toBeLessThan(floor + 24); }
  }
  expect(checked).toBeGreaterThan(8);
});

it('戰場、平靜圖和港口小圖都登記好了', () => {
  expect(set).toBe('eclipse');
  for (const id of ['bosses/eclipse', 'bosses/eclipse-show', 'bosses/eclipse-card', 'bosses/eclipse-calm', 'scenes/eclipse-plate', 'scenes/eclipse-mask', 'scenes/eclipse-orbs', 'scenes/eclipse-props', 'scenes/harbor-foe-eclipse']) expect(assets.get(id), id).toBeDefined();
});

it('黑焰和煙是慢慢變淡，不用帶白藍邊的消失方式', () => {
  const soft = new Set(['wave', 'splash', 'blast', 'dust', 'dust-low', 'smoke', 'gust']);
  for (const [name, { effects = [] }] of Object.entries(eclipse.actions)) for (const { art, keys } of effects) if ((typeof art === 'string' ? [art] : art.map(([, one]) => one)).some(one => soft.has(one))) { expect(Math.max(0, ...(keys?.cut ?? []).map(([, cut]) => cut)), `${name} ${art}`).toBe(0); expect(keys?.a?.at(-1)?.[1], `${name} ${art}`).toBe(0); }
});

it('蹲得再低，腳也不會被壓成一條線', () => {
  const skeleton = new BossSkeleton(JSON.parse(readFileSync('src/assets/bosses/eclipse/layout.json', 'utf8')), eclipse.rig);
  for (const action of Object.keys(eclipse.actions)) {
    const player = new BossPlayer(skeleton, eclipse.actions); if (action !== 'idle') player.play(action);
    for (let ms = 0, { length } = player; ms < length; ms += 40) { player.to(ms); const { frames } = player.posture(); for (const { id, low } of skeleton.limbs) expect(frames[low * 6 + 3], `${action} ${ms} ${id}`).toBeGreaterThan(.3); }
  }
});

it('受擊壓扁的途中換階或打倒：每一格都是當時的體型乘上壓扁的比例，結束後不會跳', () => {
  const boss = new Boss(eclipse, JSON.parse(readFileSync('src/assets/bosses/eclipse/layout.json', 'utf8')), new Texture()), root = new Group();
  root.add(new Mesh(new BufferGeometry(), new ShaderMaterial()));
  const standee = { root, height: 1, at: { y: 0 }, place() {}, glow() {} }, stage = { calm: false, level: 'high', stand: () => standee, dismiss() {} } as unknown as Stage, foe = new Beast(boss, 'eclipse', stage, 0);
  const natural = () => (boss as unknown as { scale: number }).scale * boss.grown * boss.shrink, { scale } = boss.root;
  const watch = (ms: number) => { let pressed = 0; const sizes = new Set<string>(); for (let past = 0; past < ms; past += 16) {
    foe.advance(16); const size = natural(), k = boss.squash; pressed = Math.max(pressed, k); sizes.add(size.toFixed(4));
    expect(scale.x).toBeCloseTo(size * (1 + .035 * k), 8); expect(scale.y).toBeCloseTo(-size * (1 - .06 * k), 8); expect(scale.z).toBeCloseTo(size, 8);
  } expect(pressed).toBeGreaterThan(.3); expect(boss.squash).toBe(0); expect(scale.x).toBeCloseTo(-scale.y, 10); return sizes.size; };
  // 矮畫面：牠先縮小，才放得進血條下面
  foe.form(0); foe.fit(2, 2.1); foe.advance(16); expect(boss.shrink).toBeLessThan(1);
  foe.jolt(.5, 0, 0); foe.form(3); expect(watch(900)).toBeGreaterThan(1); expect(boss.grown).toBeCloseTo(1.24);
  foe.evolve(2); for (let past = 0; past < 250; past += 16) foe.advance(16);
  foe.jolt(.8, 60, 0); expect(watch(1200)).toBeGreaterThan(1);
  foe.defeat(); foe.jolt(1, 40, 0); expect(watch(1500)).toBeGreaterThan(1); expect(boss.shrink).toBe(1);
});
