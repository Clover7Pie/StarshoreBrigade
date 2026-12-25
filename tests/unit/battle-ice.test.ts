import { describe, expect, test } from 'vitest';
import type { InstancedBufferGeometry, Mesh } from 'three';
import { Ice } from '../../src/game/battle/show/ice';
import type { Effects } from '../../src/game/stage/effects/effects';
import type { Stage } from '../../src/game/stage/stage';

/** 只看冰本身：舞台和特效記下被叫了幾次就好。 */
const make = () => {
  let sparks = 0;
  const ice = new Ice({ flash: () => {} } as unknown as Stage, { add: () => { sparks++; }, under: () => { sparks++; } } as unknown as Effects);
  const [pillars, shield] = ice.root.children as [Mesh<InstancedBufferGeometry>, Mesh];
  const at = [1, .8, 0] as const;
  let rule = 0;
  const walk = (ms: number, away = false) => { for (let t = 0; t < ms; t += 16) { rule += 16; ice.update(rule, 16, at, 1.6, away); } };
  return { ice, shield, at, walk, count: () => pillars.visible ? pillars.geometry.instanceCount : 0, sparks: () => sparks, rule: () => rule };
};

describe('冰晶護盾', () => {
  test('立起來就一直擋著，打中才碎，碎完收乾淨', () => {
    const { ice, shield, at, walk, count, sparks } = make();
    walk(200); expect([shield.visible, count()]).toEqual([false, 0]);
    ice.raise(at, 1.6, 4); walk(500);
    expect([ice.shielded, shield.visible]).toEqual([true, true]); expect(count()).toBeGreaterThan(0);
    walk(8000); expect(shield.visible).toBe(true);
    const before = sparks(); ice.crack(at, 1.6, true);
    expect(sparks()).toBeGreaterThan(before); expect(ice.shielded).toBe(false);
    walk(400); expect([shield.visible, count()]).toEqual([false, 0]);
  });
  test('沒有立盾時被打中，什麼都不會碎', () => {
    const { ice, at, sparks } = make();
    ice.crack(at, 1.6, false); expect(sparks()).toBe(0);
  });
  test('換波或倒下就收掉', () => {
    const { ice, shield, at, walk, count } = make();
    ice.raise(at, 1.6, 2); walk(300); ice.clear();
    expect([ice.shielded, shield.visible, count()]).toEqual([false, false, 0]);
  });
});

describe('冰晶反擊', () => {
  test('冰柱一根接一根竄過去，打中那一刻首領腳下才冒出整叢，之後融掉', () => {
    const { ice, walk, count, rule } = make();
    ice.aim(rule(), rule() + 224, [2, 0, 0], [6, 0, 0]);
    walk(80); const few = count(); walk(128); const many = count();
    expect(few).toBeGreaterThan(0); expect(many).toBeGreaterThan(few);
    walk(16); ice.burst(); walk(100); expect(count()).toBeGreaterThan(many);
    walk(1000); expect(count()).toBe(0);
  });
  test('反擊打倒首領：整叢照樣冒出來再融掉；別人先打倒的，路上的冰柱收掉', () => {
    const { ice, walk, count, rule } = make();
    ice.aim(rule(), rule() + 224, [2, 0, 0], [6, 0, 0]);
    walk(224); const many = count(); ice.burst(); ice.settle(); walk(100);
    expect(count()).toBeGreaterThan(many);
    walk(1000); expect(count()).toBe(0);
    ice.aim(rule(), rule() + 224, [2, 0, 0], [6, 0, 0]);
    walk(120); ice.settle(); walk(16);
    expect(count()).toBe(0);
  });
  test('打中之前先分出勝負：不會一直留在場上', () => {
    const { ice, walk, count, rule } = make();
    ice.aim(rule(), rule() + 224, [2, 0, 0], [6, 0, 0]);
    walk(900); expect(count()).toBe(0);
  });
});
