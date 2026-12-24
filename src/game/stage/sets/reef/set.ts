import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, print, prints, reefCards } from './cards';
import { eclipses, lit, type Mood, moods, shine } from './moods';
import { sky, sunAt } from './sky';
import { surf } from './surf';
import { tide } from './tide';
import { weather } from './weather';

// 赤礁淺灘：第一個戰場。做法與「做一個新戰場」的步驟寫在 art/scenes/reef/README.md。
// 角色站在 z=0，往 -z 依序是沙灘、水線（約 -8.5）、海、遠方礁岩；公尺為單位，角色約 2.4 高。

/** 角色身後的礁石。x 要避開畫面正中央：那裡留給日蝕和大字。 */
const behind: readonly Card[] = [
  { piece: 'stacks', x: 9, z: -120, wide: 10, far: true },
  { piece: 'cliff', x: -62, z: -125, wide: 34, far: true, flip: true },
  { piece: 'shelf', x: 66, z: -130, wide: 30, far: true },
  { piece: 'arch', x: -21, z: -60, wide: 14, sink: .3 },
  { piece: 'stacks', x: -46, z: -58, wide: 13, sink: .3, flip: true },
  { piece: 'stacks', x: 38, z: -66, wide: 11, sink: .3 },
  { piece: 'jagged', x: 1.4, z: -34, wide: 5.2, sink: .25 },
  { piece: 'cliff', x: 24.5, z: -33, wide: 15, sink: .3 },
  { piece: 'boulders', x: -31, z: -31, wide: 9, sink: .3 },
  { piece: 'shelf', x: -13.5, z: -17, wide: 7.6, sink: .15 },
  { piece: 'boulders', x: 14.6, z: -16.5, wide: 3.6, sink: .2, flip: true },
  { piece: 'jagged', x: 23, z: -15, wide: 5, sink: .2 },
  { piece: 'pebbles', x: -3.4, z: -5.2, wide: 1.3 }, { piece: 'weed', x: 8.8, z: -5.6, wide: 1.7 },
  { piece: 'tide', x: -10.5, z: -4.4, wide: 2.7 }, { piece: 'coral', x: 11.6, z: -4, wide: 2.2 },
];
/** 角色前方的小東西，手牌右側露出的沙灘看得到。 */
const before: readonly Card[] = [
  { piece: 'tide', x: 7.9, z: 2.2, wide: 2.1, flip: true }, { piece: 'pebbles', x: 5.6, z: 3.4, wide: .95 },
  { piece: 'scallops', x: 5.3, z: 6, wide: .62 }, { piece: 'starfish', x: 4.1, z: 6.6, wide: .72 },
  { piece: 'coralRock', x: 5.4, z: 8.2, wide: 1.15 }, { piece: 'shell', x: 3.35, z: 8.6, wide: .42 },
  { piece: 'coral', x: -7.6, z: 3.2, wide: 1.7 }, { piece: 'starfish', x: -4.6, z: 5.4, wide: .6, flip: true },
  { piece: 'shell', x: -.6, z: 6.8, wide: .42, flip: true }, { piece: 'pebbles', x: 1.8, z: 5, wide: .8 },
];

export default {
  assets: ['scenes/reef-sky-fair', 'scenes/reef-sky-storm', 'scenes/reef-waves', 'scenes/reef-rocks'],
  async load(scope) {
    const [fairMap, stormMap, waves, rocks] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), dark = new Dial<{ amount: number }>({ amount: 0 });
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), wander = number(), churn = number(), blow = number(), lift = number(), eclipse = number(), storming = number();
    // 天空和海面的程式各自宣告了 haze，光和空氣那份優先。
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture },
      fairMap: { value: fairMap }, stormMap: { value: stormMap }, waves: { value: waves }, rocks: { value: rocks }, sunAt: { value: sunAt }, flow, wander, churn, blow, lift, eclipse, storming };
    const sea = tide(air, look), rollers = surf(air, look), heaven = sky(air, look), drops = weather(air, look), back = reefCards(air, look, behind, -3), front = reefCards(air, look, before, 3);
    rollers.mesh.renderOrder = -2;
    scene.add(heaven, sea, back, rollers.mesh, front, drops);

    let form = 0, quiet = false, calm = false, bolt = 0, nextBolt = 3;
    const paint = () => {
      const { amount } = dark.now, now = lit(mood.now, amount);
      for (const [key, tone] of Object.entries(tones)) { const value = now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      eclipse.value = amount;
      storming.value = now.storm;
      shine(air, now, amount);
    };
    paint();
    return {
      scene, air, sway: .10,
      room: { side: 1.4, up: .5, down: .6, near: 3.6 },
      shots: { battle: { at: [0, 1.7, 14], look: [0, -7.78, -86], fov: 34 } },
      enter(renderer) { brush.paint(renderer); print(renderer, marks, rocks!, [...behind, ...before]); },
      update(now: number, delta: number, camera: PerspectiveCamera) {
        time.value = now;
        mood.step(delta); dark.step(delta);
        paint();
        // 流動是累加的：海況變快變慢時，浪從原來的位置接著走。
        flow.value += delta * tones.pace.value;
        wander.value += delta * tones.drift.value;
        churn.value += delta * tones.drift.value * 9;
        // 飛沫被風吹走的距離也要累加，換階時風變強才不會整片跳走。
        blow.value += delta * tones.pace.value * (1 + tones.spray.value * 4);
        lift.value += delta * tones.pace.value * (.12 - .25 * tones.spray.value);
        rollers.sort(flow.value, tones.surge.value);
        heaven.position.copy(camera.position);
        // 閃電：快速亮兩下再暗掉
        if (!calm && tones.lightning.value > .5 && (nextBolt -= delta) <= 0) { bolt = .55; nextBolt = 60 / tones.lightning.value * (.6 + .8 * Math.abs(Math.sin(now * 12.7))); }
        bolt = Math.max(0, bolt - delta);
        const lit = bolt > .47 || bolt < .38 ? bolt / .55 : .12;
        uniforms.flash.value = calm || !bolt ? 0 : lit * .8;
      },
      phase(to: number, seconds: number) {
        form = MathUtils.clamp(Math.round(to), 0, 3);
        mood.turn(moods[form]!, seconds);
        if (!quiet) dark.turn({ amount: eclipses[form]! }, seconds);
      },
      eclipse(amount: number | null, seconds: number) {
        quiet = amount !== null;
        dark.turn({ amount: MathUtils.clamp(amount ?? eclipses[form]!, 0, 1) }, seconds);
      },
      tune(level: Level, still: boolean) {
        calm = still;
        const wanted = { high: 2, mid: 1, low: 0 }[level];
        if (sea.material.defines!.LEVEL !== wanted) { sea.material.defines!.LEVEL = wanted; sea.material.needsUpdate = true; }
        drops.geometry.setDrawRange(0, { high: Infinity, mid: 660, low: 360 }[level]);
      },
    };
  },
} satisfies StageSetDef;
