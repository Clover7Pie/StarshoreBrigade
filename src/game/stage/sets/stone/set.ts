import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, print, prints, stoneCards } from './cards';
import { abyss, clouds, farBanks, nearBanks } from './clouds';
import { eclipses, lit, type Mood, moods, shine } from './moods';
import { sky, sunAt } from './sky';
import { terrace } from './terrace';
import { weather } from './weather';

// 浮空岩島：玄龜的戰場。做法和赤礁淺灘同一套，步驟寫在 art/scenes/reef/README.md，這裡的拆圖方式寫在 art/scenes/stone/README.md。
// 角色站在 z=0，往 -z 依序是石板平台、崖邊的草和矮石（約 -9.4）、雲海、遠方的浮島；公尺為單位，角色約 2.4 高。

/** 遠方的浮島。畫面中央偏左（方位 -0.02）留給日蝕；手機上從地平線到血條只有一小段，島都要縮在那段裡。 */
const aloft: readonly Card[] = [
  { piece: 'chip', x: 26, z: -262, wide: 14, lift: 7, far: .10 }, { piece: 'crag', x: -32, z: -250, wide: 13, lift: 13, far: .10 },
  { piece: 'islet', x: 102, z: -240, wide: 25, lift: -5, far: .16, flip: true }, { piece: 'chip', x: -132, z: -236, wide: 15, lift: 12, far: .1, flip: true },
  { piece: 'islet', x: -92, z: -206, wide: 20, lift: -3, far: .10 }, { piece: 'isle', x: -44, z: -186, wide: 33, lift: -3.4, far: .04 },
];
/** 平台上、角色身後。 */
const behind: readonly Card[] = [
  { piece: 'ledge', x: -4.6, z: -9.1, wide: 2.3 }, { piece: 'step', x: .8, z: -9, wide: 1.9 }, { piece: 'slab', x: 5.4, z: -9.1, wide: 1.8 }, { piece: 'shelf', x: -1.9, z: -8.9, wide: 1.4 },
  { piece: 'ledge', x: 9.2, z: -8.8, wide: 2.2, flip: true }, { piece: 'step', x: -13.4, z: -9, wide: 2 }, { piece: 'wall', x: 15.8, z: -8.8, wide: 3, flip: true },
  { piece: 'lantern', x: -8.6, z: -7.6, wide: 3.7 }, { piece: 'shrine', x: 11.6, z: -7.7, wide: 3.7 }, { piece: 'wall', x: -16.8, z: -7.4, wide: 3.4 },
  { piece: 'grass', x: -6.2, z: -6.6, wide: 1.5 }, { piece: 'tuft', x: 7.7, z: -6.8, wide: 1.5, flip: true }, { piece: 'sprig', x: 2.7, z: -7.6, wide: 1.3 }, { piece: 'tuft', x: -11.6, z: -4.6, wide: 1.9 }, { piece: 'sprig', x: 10.8, z: -4.2, wide: 1.5 },
];
/** 角色前方的小東西，手牌右側露出的平台看得到。 */
const before: readonly Card[] = [
  { piece: 'meadow', x: 8.4, z: 2.4, wide: 2.6 }, { piece: 'slab', x: 5.9, z: 3.5, wide: .95 }, { piece: 'sprig', x: 4.4, z: 5.9, wide: .9 },
  { piece: 'tuft', x: 5.4, z: 7.7, wide: 1.2, flip: true }, { piece: 'grass', x: -7.8, z: 3.1, wide: 1.9 }, { piece: 'sprig', x: -4.4, z: 5.2, wide: 1, flip: true },
  { piece: 'shelf', x: 3.5, z: 8.4, wide: .62 }, { piece: 'sprig', x: 1.6, z: 6.4, wide: .8 },
];

export default {
  assets: ['scenes/stone-sky-fair', 'scenes/stone-sky-storm', 'scenes/stone-clouds', 'scenes/stone-rocks'],
  async load(scope) {
    const [fairMap, stormMap, banks, rocks] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), dark = new Dial<{ amount: number }>({ amount: 0 });
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), wander = number(), churn = number(), blow = number(), eclipse = number(), storming = number();
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture },
      fairMap: { value: fairMap }, stormMap: { value: stormMap }, banks: { value: banks }, rocks: { value: rocks }, sunAt: { value: sunAt }, flow, wander, churn, blow, eclipse, storming };
    const heaven = sky(air, look), floor = terrace(air, look), wind = weather(air, look);
    scene.add(heaven, abyss(air, look), clouds(air, look, farBanks, -8), stoneCards(air, look, aloft, -7), clouds(air, look, nearBanks, -6), floor, stoneCards(air, look, behind, -3), stoneCards(air, look, before, 3), wind);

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
        // 會變速的都用累加的，換階段時從原來的位置接著走。
        flow.value += delta * tones.pace.value;
        wander.value += delta * tones.drift.value;
        churn.value += delta * tones.drift.value * 9;
        blow.value += delta * tones.pace.value * tones.pace.value;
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
        if (floor.material.defines!.LEVEL !== wanted) { floor.material.defines!.LEVEL = wanted; floor.material.needsUpdate = true; }
        wind.geometry.setDrawRange(0, { high: Infinity, mid: 600, low: 330 }[level]);
      },
    };
  },
} satisfies StageSetDef;
