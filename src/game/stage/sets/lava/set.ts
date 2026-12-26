import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, lavaCards, print, prints } from './cards';
import { embers } from './embers';
import { type Aloft, aloft, ground, mists, mountain, sunAt } from './field';
import { eclipses, lit, type Mood, moods, shine } from './moods';

// 熔岩火山：炎蜥的戰場。做法和赤礁淺灘同一套，步驟寫在 art/scenes/reef/README.md，這裡的拆圖方式寫在 art/scenes/lava/README.md。
// 角色站在 z=0，往 -z 依序是龜裂的岩地、岩塊邊緣（約 -9.4）、熔岩河、火山；公尺為單位，角色約 2.4 高。

/** 立在岩地後緣和兩側的石柱、黑曜岩。中央和火山前面留空。 */
const behind: readonly Card[] = [
  { piece: 'column', x: -13.6, z: -8.6, wide: 3.6 }, { piece: 'column', x: 13.2, z: -8.4, wide: 3.4, flip: true }, { piece: 'boulder', x: 10.7, z: -8.0, wide: 2.6, flip: true },
  { piece: 'shard', x: -11.0, z: -7.8, wide: 1.9 }, { piece: 'rocks', x: -9.4, z: -7.4, wide: 1.2 }, { piece: 'slab', x: -5.6, z: -9.2, wide: 3.0 }, { piece: 'shard', x: 1.0, z: -9.0, wide: 1.25, flip: true }, { piece: 'vent', x: -2.2, z: -8.6, wide: 1.4 },
  { piece: 'slab', x: 7.4, z: -9.0, wide: 3.2, flip: true }, { piece: 'shard', x: 9.2, z: -7.0, wide: 1.3, flip: true }, { piece: 'rocks', x: 3.6, z: -9.2, wide: 1.1, flip: true },
];
/** 角色前方的小東西，手牌右側露出的岩地看得到。 */
const before: readonly Card[] = [
  { piece: 'shard', x: 8.6, z: 2.4, wide: 1.5, flip: true }, { piece: 'rocks', x: 6.5, z: 3.8, wide: .8 }, { piece: 'vent', x: 5.9, z: 7.2, wide: .7 }, { piece: 'boulder', x: -8.2, z: 3, wide: 1.7 }, { piece: 'rocks', x: -4.9, z: 5.2, wide: .6, flip: true }, { piece: 'rocks', x: 3.7, z: 8.2, wide: .42 },
];
/** 火山口的噴發和飄過去的灰雲。位置是主景圖上的比例。 */
const sky: readonly Aloft[] = [
  { piece: 'cloud', at: [.80, .16], wide: .60, drift: .006, thick: .9 }, { piece: 'cloud', at: [.40, .04], wide: .80, flip: true, thick: 1 }, { piece: 'cloud', at: [.60, .07], wide: .46, thick: .85 },
  { piece: 'fountain', at: [.311, .345], wide: .30 },
];

export default {
  assets: ['scenes/lava-plate', 'scenes/lava-rocks'],
  async load(scope) {
    const [plate, rocks] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), dark = new Dial<{ amount: number }>({ amount: 0 });
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), eclipse = number();
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture }, plate: { value: plate }, rocks: { value: rocks }, sunAt: { value: sunAt }, flow, eclipse };
    const far = mountain(air, look), high = aloft(air, look, sky), haze = mists(air, look), dust = embers(air, look);
    scene.add(far, ...high, ground(air, look), ...haze, lavaCards(air, look, behind, -3), lavaCards(air, look, before, 3), dust);

    let form = 0, quiet = false;
    const paint = () => {
      const { amount } = dark.now, now = lit(mood.now, amount);
      for (const [key, tone] of Object.entries(tones)) { const value = now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      eclipse.value = amount;
      high.forEach((mesh, i) => { mesh.visible = (sky[i]!.piece === 'fountain' ? now.erupt : now.ash) > .02; });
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
        // 快慢會變，用累加的，換階段時從原來的位置接著走。
        flow.value += delta * tones.pace.value;
        for (const mesh of [far, ...high]) mesh.position.copy(camera.position);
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
      tune(level: Level) {
        dust.geometry.setDrawRange(0, { high: Infinity, mid: 480, low: 288 }[level]);
        haze[1]!.visible = level !== 'low';
      },
    };
  },
} satisfies StageSetDef;
