import { Color, PerspectiveCamera } from 'three';
import { expect, test } from 'vitest';
import { Dial } from '../../src/game/stage/dial';
import { SlowWatch } from '../../src/game/stage/quality';
import { Rig } from '../../src/game/stage/rig';
import type { Shot } from '../../src/game/stage/types';

const shot: Shot = { at: [0, 1.7, 14], look: [0, -7.78, -86], fov: 34 };
const run = (rig: Rig, seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += 1 / 60) { rig.step(1 / 60); each?.(); } };
/** 加上小動作後的鏡頭位置。 */
const seat = (rig: Rig) => { const camera = new PerspectiveCamera(); camera.position.set(...shot.at); rig.apply(camera); return camera.position.toArray(); };

test('推近時目標在畫面上的方向不變，停住後自己回到原位', () => {
  const rig = new Rig();
  rig.push(shot, { to: [3, 1, 0], by: .2, seconds: .2, hold: .1, back: .3 });
  run(rig, .22);
  const [x, y, z] = seat(rig), before = [3 / 14, (1 - 1.7) / 14];
  expect(z).toBeLessThan(12);
  expect((3 - x!) / z!).toBeCloseTo(before[0]!, 5);
  expect((1 - y!) / z!).toBeCloseTo(before[1]!, 5);
  run(rig, 1);
  expect(rig.drift).toBe(0);
  expect(seat(rig)).toEqual([...shot.at]);
});

test('推到一半改推別處或直接回家都不會跳，最後仍回到原位', () => {
  const rig = new Rig();
  let last = seat(rig), jump = 0;
  const watch = () => { const now = seat(rig); jump = Math.max(jump, Math.hypot(...now.map((value, i) => value - last[i]!))); last = now; };
  rig.push(shot, { to: [4, 1, 0], by: .2, seconds: .3, hold: Infinity });
  run(rig, .1, watch);
  rig.push(shot, { to: [-4, 1, 0], by: .2, seconds: .3, hold: Infinity });
  run(rig, 2, watch);
  expect(rig.drift).toBeGreaterThan(1);
  rig.home(.3);
  run(rig, .5, watch);
  expect(jump).toBeLessThan(.6);
  expect(rig.drift).toBe(0);
});

test('推近再多也不超過場景給的範圍', () => {
  const rig = new Rig(), room = { side: 1, up: .4, down: .4, near: 3 };
  for (const to of [[30, 0, 0], [-30, 9, 0], [0, -20, 0], [0, 1, -60]] as const) {
    rig.push(shot, { to, by: 1, seconds: 0, hold: Infinity }, room);
    run(rig, .1);
    const [x, y, z] = seat(rig);
    expect(Math.abs(x!)).toBeLessThanOrEqual(1.0001);
    expect(Math.abs(y! - 1.7)).toBeLessThanOrEqual(.4001);
    expect(14 - z!).toBeLessThanOrEqual(3.0001);
  }
});

test('停頓只停場景時間，震動會自己停下來', () => {
  const rig = new Rig();
  rig.freeze(.1);
  expect(rig.step(.06)).toBe(0);
  expect(rig.step(.06)).toBeCloseTo(.02);
  expect(rig.step(.06)).toBe(.06);
  rig.shake(1, .3);
  let most = 0;
  run(rig, .3, () => { most = Math.max(most, rig.drift); });
  expect(most).toBeGreaterThan(.05);
  run(rig, .1);
  expect(rig.drift).toBe(0);
});

test('簡化演出時不震動也不晃，推近仍然有', () => {
  const rig = new Rig();
  rig.calm = true;
  rig.shake(1.5, 1);
  for (let i = 0; i < 40; i++) { rig.step(1 / 60, .1); expect(seat(rig)).toEqual([...shot.at]); }
  rig.push(shot, { to: [0, 1, 0], by: .1, seconds: 0, hold: Infinity });
  rig.step(1 / 60);
  expect(seat(rig)[2]).toBeCloseTo(12.6);
});

test('天色轉到一半改目標，從當下接著轉，最後準確停在目標', () => {
  const tones = (value: number, color: string) => ({ value, color: new Color(color) }), a = tones(0, '#000000'), b = tones(1, '#ffffff'), c = tones(-2, '#ff0000');
  const dial = new Dial(a);
  dial.turn(b, 1);
  for (let i = 0; i < 30; i++) dial.step(1 / 60);
  const half = dial.now.value;
  expect(half).toBeCloseTo(.5, 1);
  dial.turn(c, 1);
  dial.step(1 / 60);
  expect(Math.abs(dial.now.value - half)).toBeLessThan(.02);
  for (let i = 0; i < 70; i++) dial.step(1 / 60);
  expect(dial.now.value).toBe(-2);
  expect(dial.now.color.getHex()).toBe(c.color.getHex());
  expect(dial.moving).toBe(false);
  // 設定本身不能被轉盤改掉。
  expect([a.value, b.value, b.color.getHex()]).toEqual([0, 1, 0xffffff]);
});

test('持續太慢才降畫質，偶爾頓一下或載入的長停頓不算', () => {
  const feed = (gap: (i: number) => number, count = 400) => { const watch = new SlowWatch(); let drops = 0; for (let i = 0; i < count; i++) if (watch.feed(gap(i))) drops++; return drops; };
  expect(feed(() => 16)).toBe(0);
  expect(feed(i => i % 10 ? 16 : 120)).toBe(0);
  expect(feed(i => i < 50 ? 900 : 30)).toBe(0);
  expect(feed(() => 45, 160)).toBe(1);
});
