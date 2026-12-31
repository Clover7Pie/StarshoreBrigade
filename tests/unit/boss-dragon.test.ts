import { readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createBattle, resumeBattle, type Battle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { battleOf } from '../../src/game/bosses/battle';
import dragon from '../../src/game/bosses/dragon';
import { assets } from '../../src/game/shell/catalog';
import { Moon } from '../../src/game/stage/sets/dragon/moon';
import { eclipses, moods } from '../../src/game/stage/sets/dragon/moods';
import { heroIds } from '../../src/hunt/heroes';

const { mechanic, strikes, set, card } = battleOf('dragon');
const setup = (crew: number, seed: number): BattleSetup => ({ boss: 'dragon', seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu: true })) });
/** 從首領剩幾成血開始，直接進到後面的階段。 */
const wounded = (at: BattleSetup, share: number): Battle => {
  const { data } = JSON.parse(createBattle(at).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = Math.round(data.start.progress.boss * share);
  return resumeBattle(seal(data)).battle!;
};

describe('破月的橫條和提示', () => {
  it('只有滿月、月蝕要破月，初月、霜月沒有橫條', () => {
    for (const [share, form] of [[1, 0], [.7, 1], [.45, 2], [.2, 3]] as const) {
      const state = wounded(setup(4, 7), share).state(), bar = mechanic!.progress!(state, 0);
      expect(state.attack.form).toBe(form);
      if (form < 2) expect(bar).toBeNull(); else expect(bar).toMatchObject({ done: false, parts: [], text: '兩人各 4 連或追擊' });
    }
    expect(mechanic!.progress!(wounded(setup(1, 7), .45).state(), 0)!.text).toBe('4 連或追擊');
  });
  it('打起來時，誰打中、還差幾個人、破了沒都和核心一樣', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const battle = wounded(setup(4, seed), .45);
      for (let ms = 0; ms < 40_000; ms += 400) {
        battle.advance(400); const state = battle.state(), bar = mechanic!.progress!(state, 0); if (!bar) continue;
        expect(bar.done).toBe(state.brokenBy !== ''); expect(bar.parts).toEqual(state.moonHits.map(seat => ({ kind: 'seat', seat, done: true })));
        expect(bar.text).toBe(bar.done ? '破月！' : state.moonHits.length ? '再一人 4 連或追擊' : '兩人各 4 連或追擊'); seen.add(bar.text);
      }
    }
    expect([...seen].sort()).toEqual(['兩人各 4 連或追擊', '再一人 4 連或追擊', '破月！'].sort());
  }, 60_000);
  it('提示只在說得通的時候說', () => {
    const at = (share: number, change: (state: BattleState) => Partial<BattleState> = () => ({})) => { const state = wounded(setup(4, 7), share).state(); return { ...state, ...change(state) }; };
    const says = (state: BattleState) => mechanic!.tips!.filter(tip => tip.when(state, 0)).map(({ id }) => id);
    expect(says(at(1))).toEqual([]); expect(says(at(.45))).toEqual(['moon']);
    expect(says(at(.45, () => ({ moonHits: [1] })))).toEqual(['crack']); expect(says(at(.45, () => ({ moonHits: [1, 2], brokenBy: '破' })))).toEqual([]);
    for (const { say } of mechanic!.tips!) for (const text of Object.values(say)) expect([...text].length, text).toBeLessThanOrEqual(16);
  });
});

describe('天上的月亮', () => {
  const run = (moon: Moon, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) moon.step(1 / 60); };
  it('先裂一半，再炸碎，最後拼得回來', () => {
    const moon = new Moon(); moon.crack(); run(moon, .5); expect(moon.now).toMatchObject({ crack: 1, burst: 0, here: 1 });
    moon.shatter(); run(moon, 1); expect(moon.now).toMatchObject({ burst: 1, open: 1, rays: 0 });
    moon.mend(); run(moon, 1); expect(moon.now).toEqual({ crack: 0, burst: 0, fall: 0, here: 1, rays: 0, open: 0 });
  });
  it('沒破就砸到地上才碎，途中重來也回得到天上', () => {
    const moon = new Moon(); moon.drop(.75); run(moon, .4); expect(moon.now.fall).toBeGreaterThan(0); expect(moon.now.burst).toBe(0);
    run(moon, 1.5); expect(moon.now).toMatchObject({ fall: 1, burst: 1, here: 0 });
    moon.drop(.75); run(moon, .3); moon.mend(); run(moon, 1); expect(moon.now).toEqual({ crack: 0, burst: 0, fall: 0, here: 1, rays: 0, open: 0 });
    moon.set(1); expect(moon.now.crack).toBe(1);
  });
  it('四階各是哪一顆月亮：初月是缺的，月蝕才是黑的', () => {
    expect(moods.map(({ full, frost, dark, crescent }) => [full, frost, dark, crescent])).toEqual([[1, 0, 0, 1], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]]);
    expect(eclipses).toEqual([0, 0, 0, 1]);
  });
});

it('四招都有動作，用到的素材都在，首領加戰場不超過 8 MB', () => {
  for (const { action } of Object.values(strikes)) expect(Object.keys(dragon.actions)).toContain(action);
  expect(Object.keys(strikes)).toHaveLength(4); expect(set).toBe('dragon'); expect(assets.has(card!)).toBe(true);
  const size = (folder: string) => readdirSync(folder).reduce((sum, name) => sum + statSync(`${folder}/${name}`).size, 0);
  const own = ['src/assets/bosses', 'src/assets/scenes'].flatMap(root => readdirSync(root).filter(name => /^dragon/.test(name)).map(name => `${root}/${name}`));
  expect(own.reduce((sum, folder) => sum + size(folder), 0)).toBeLessThan(8 * 2 ** 20);
});
