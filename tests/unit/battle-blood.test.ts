import { describe, expect, test } from 'vitest';
import type { InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { Blood } from '../../src/game/battle/show/blood';
import type { Effects } from '../../src/game/stage/effects/effects';
import type { Stage } from '../../src/game/stage/stage';

/** 只看血月和血珠本身：舞台和特效記下被叫了幾次就好。 */
const make = (calm = false) => {
  let sparks = 0;
  const effects = { add: () => { sparks++; }, under: () => { sparks++; } } as unknown as Effects;
  const blood = new Blood({ flash: () => {}, calm } as unknown as Stage, effects);
  const [moon, fire, drops] = blood.root.children as [Mesh<never, ShaderMaterial>, Mesh, Mesh<InstancedBufferGeometry>];
  const post = [-1, 1, 0] as const;
  let chest: readonly [number, number, number] = post;
  const walk = (ms: number, away = false) => { chest = away ? [2, 1, 0] : post; for (let t = 0; t < ms; t += 16) blood.update(16, chest, post, 1.6, away); };
  return { blood, moon, fire, post, walk, count: () => drops.visible ? drops.geometry.instanceCount : 0, sparks: () => sparks };
};

describe('血月', () => {
  test('狂暴的這一波一直掛著，人衝上去打也留在原位；換波才退掉', () => {
    const { blood, moon, fire, post, walk } = make();
    walk(200); expect([moon.visible, fire.visible]).toEqual([false, false]);
    blood.sync(true); blood.pay(post, post, 1.6, 2); walk(600);
    expect([blood.raging, moon.visible, fire.visible]).toEqual([true, true, true]);
    const { x, y } = moon.position;
    walk(9000, true); expect([moon.visible, fire.visible]).toEqual([true, false]);
    expect([moon.position.x, moon.position.y]).toEqual([x, y]);
    blood.sync(false); walk(100); expect(moon.visible).toBe(true);
    walk(400); expect([blood.raging, moon.visible, fire.visible]).toEqual([false, false, false]);
  });
  test('沒付血就讀到狂暴的戰況（接續、重連），血月一樣升起來', () => {
    const { blood, moon, walk } = make();
    blood.sync(true); walk(600); expect(moon.visible).toBe(true);
    expect(moon.material.uniforms.grow!.value).toBe(1);
  });
  test('減少動態：血月照樣掛著，火焰不跳', () => {
    const { blood, moon, walk } = make(true);
    blood.sync(true); walk(3000);
    expect([moon.visible, moon.material.uniforms.beat!.value]).toEqual([true, 0]);
  });
});

describe('吸血', () => {
  test('血珠飛到她身上，才寫補了幾血，而且只寫一次', () => {
    const { blood, walk, count } = make();
    let shown = 0;
    blood.drink([3, 1.4, 0], 2, () => { shown++; });
    walk(320); expect(count()).toBeGreaterThan(4); expect(shown).toBe(0);
    walk(500); expect(shown).toBe(1);
    walk(2000); expect([count(), shown]).toEqual([0, 1]);
  });
  test('有吸到、還沒累積到補血：只有兩小滴，不寫數字', () => {
    const { blood, walk, count } = make();
    let shown = 0;
    blood.drink([3, 1.4, 0], 0, () => { shown++; });
    walk(320); expect(count()).toBe(2);
    walk(2000); expect([count(), shown]).toEqual([0, 0]);
  });
  test('首領倒下：月亮退掉，飛出來的血珠照樣補到', () => {
    const { blood, moon, walk } = make();
    let shown = 0;
    blood.sync(true); walk(600); blood.drink([3, 1.4, 0], 1, () => { shown++; }); blood.settle(); walk(900);
    expect([moon.visible, shown]).toEqual([false, 1]);
  });
  test('重試或離開：全部收掉，不會遲到補一次數字', () => {
    const { blood, moon, walk, count } = make();
    let shown = 0;
    blood.sync(true); walk(600); blood.drink([3, 1.4, 0], 1, () => { shown++; }); walk(100); blood.clear(); walk(1000);
    expect([blood.raging, moon.visible, count(), shown]).toEqual([false, false, 0, 0]);
  });
  test('連打很多下也不會超過上限', () => {
    const { blood, walk, count } = make();
    for (let i = 0; i < 30; i++) blood.drink([3, 1.4, 0], 3, () => {});
    walk(400); expect(count()).toBeLessThanOrEqual(48);
  });
});
