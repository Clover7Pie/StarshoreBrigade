import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, resumeBattle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { battleOf } from '../../src/game/bosses/battle';
import { skies } from '../../src/game/bosses/eclipse/battle';
import eclipse from '../../src/game/bosses/eclipse';
import { BossPlayer } from '../../src/game/bosses/player';
import { BossSkeleton } from '../../src/game/bosses/skeleton';
import { heroIds, type Hero } from '../../src/hunt/heroes';
import { bossHealth } from '../../src/game/battle/facts';
import { elements } from '../../src/hunt/roster';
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
      const { text } = mechanic!.progress!(state, 0)!;
      expect(text).toBe(`${now!.colors.map(color => elements[color]).join('')}威力↑　下波${next!.colors.map(color => elements[color]).join('')}`); expect(text).not.toContain('痛');
    }
  });
  it('單數波天上是日蝕、雙數波是月蝕；打贏之後太陽回來', () => {
    expect([1, 2, 3, 4].map(wave => mechanic!.sky!(at(wave)))).toEqual([0, 1, 0, 1]);
    expect(mechanic!.sky!({ ...at(2), boss: 0 })).toBe(0); expect(mechanic!.progress!({ ...at(2), boss: 0 }, 0)).toBeNull();
  });
  it('只有魔狼會換天象', () => { for (const boss of ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon'] as const) expect(battleOf(boss).mechanic?.sky, boss).toBeUndefined(); });
});

it('夥伴的提醒：各種狀況第一次出現都有人說，四個人都有自己的說法，一句 16 字內', () => {
  const { tips } = mechanic!, said = (state: BattleState) => tips!.filter(tip => tip.when(state, 0)).map(({ id }) => id);
  expect(said(at(1))).toEqual(['sun']); expect(said(at(2))).toEqual(['moon']);
  const full = at(1); full.rows[0]!.charge = 20; expect(said(full)).toContain('keep');
  const last = at(1, 3); last.rows[0]!.hand[0]!.color = 4; expect(said(last)).toContain('eclipse-card'); last.rows[0]!.hand.forEach(card => { card.color = 0; }); expect(said(last)).not.toContain('eclipse-card');
  for (const { say } of tips!) for (const hero of heroIds as readonly Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length, say[hero]).toBeLessThanOrEqual(16); }
});

it('三次狼嚎各不相同；大場面的時刻一個接一個', () => {
  const cries = [1, 2, 3].map(to => JSON.stringify(voice!.evolve!(to))); expect(new Set([...cries, JSON.stringify(voice!.last)]).size).toBe(4);
  const { enter, evolve, defeat } = pace!, rising = (list: number[]) => expect(list).toEqual([...list].sort((a, b) => a - b));
  rising([enter!.land, enter!.roar, enter!.done, enter!.over]); rising([evolve!.burst, evolve!.done]); rising([defeat!.core, defeat!.land, defeat!.calm, defeat!.fly, defeat!.home, defeat!.over]);
  // 蓄力超過 1 秒玩家會覺得在等。
  for (const { action, wind } of Object.values(strikes)) { expect(wind).toBeLessThan(1000); expect(eclipse.actions[action]).toBeDefined(); }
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
