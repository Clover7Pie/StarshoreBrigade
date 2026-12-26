import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, forestCards, print, prints } from './cards';
import { eclipses, lit, type Mood, moods, shine } from './moods';
import { motes } from './motes';
import { ground, mists, sunAt, sunbeams, woods } from './woods';

// 遠古森林：巨鹿的戰場。做法和赤礁淺灘同一套，步驟寫在 art/scenes/reef/README.md，這裡的拆圖方式寫在 art/scenes/forest/README.md。
// 角色站在 z=0，往 -z 依序是空地、圍著空地的樹叢（約 -9.4）、霧、遠處的巨樹；公尺為單位，角色約 2.4 高。

/** 圍著空地的樹叢和倒木。 */
const behind: readonly Card[] = [
  { piece: 'thicket', x: -15.4, z: -10.6, wide: 12.4 }, { piece: 'thicket', x: -4.2, z: -10.9, wide: 11.6, flip: true }, { piece: 'thicket', x: 6.6, z: -10.7, wide: 12 }, { piece: 'thicket', x: 17, z: -10.5, wide: 12.4, flip: true },
  { piece: 'log', x: -7.2, z: -9.8, wide: 5.6 }, { piece: 'log', x: 9.8, z: -9.7, wide: 5.2, flip: true }, { piece: 'fern', x: -2.4, z: -9.6, wide: 1.6 }, { piece: 'fern', x: 5, z: -9.5, wide: 1.5, flip: true }, { piece: 'fungi', x: 1.4, z: -9.6, wide: .95 },
  { piece: 'trunk', x: -12.2, z: -8.4, wide: 5.2 }, { piece: 'bend', x: 12.6, z: -8.2, wide: 5, flip: true }, { piece: 'stump', x: 12, z: -7, wide: 1.9 }, { piece: 'fern', x: -10.6, z: -7.3, wide: 2.2 }, { piece: 'fungi', x: -9.1, z: -7.1, wide: 1.1, flip: true }, { piece: 'fungi', x: 10.4, z: -6.8, wide: 1.1 },
  { piece: 'bough', x: -10.4, z: -7.8, wide: 12.4, hang: 5.6, flip: true }, { piece: 'bough', x: 11, z: -7.6, wide: 12, hang: 5.8 },
];
/** 角色前方的小東西，手牌右側露出的空地看得到。 */
const before: readonly Card[] = [
  { piece: 'fern', x: 8.6, z: 2.6, wide: 1.9 }, { piece: 'fungi', x: 6.4, z: 3.6, wide: .75 }, { piece: 'fern', x: 5.9, z: 7.4, wide: 1.1, flip: true }, { piece: 'fern', x: -8, z: 3, wide: 1.8 }, { piece: 'fungi', x: -4.9, z: 5.2, wide: .6, flip: true }, { piece: 'fungi', x: 3.7, z: 8.2, wide: .42 },
];

export default {
  assets: ['scenes/forest-clearing', 'scenes/forest-trees'],
  async load(scope) {
    const [clearing, trees] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), dark = new Dial<{ amount: number }>({ amount: 0 });
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), eclipse = number();
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture }, clearing: { value: clearing }, trees: { value: trees }, sunAt: { value: sunAt }, flow, eclipse };
    const far = woods(air, look), beams = sunbeams(air, look), haze = mists(air, look), dust = motes(air, look);
    scene.add(far, ground(air, look), ...haze, ...beams, forestCards(air, look, behind, -3), forestCards(air, look, before, 3), dust);

    let form = 0, quiet = false;
    const paint = () => {
      const { amount } = dark.now, now = lit(mood.now, amount);
      for (const [key, tone] of Object.entries(tones)) { const value = now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      eclipse.value = amount;
      for (const ray of beams) ray.visible = now.beam > .01;
      shine(air, now, amount);
    };
    paint();
    return {
      scene, air, sway: .10,
      room: { side: 1.4, up: .5, down: .6, near: 3.6 },
      shots: { battle: { at: [0, 1.7, 14], look: [0, -7.78, -86], fov: 34 } },
      enter(renderer) { brush.paint(renderer); print(renderer, marks, trees!, [...behind, ...before]); },
      update(now: number, delta: number, camera: PerspectiveCamera) {
        time.value = now;
        mood.step(delta); dark.step(delta);
        paint();
        // 風速會變，用累加的，換階段時從原來的位置接著走。
        flow.value += delta * tones.pace.value;
        far.position.copy(camera.position);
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
        // 近處那幾條霧和光最吃效能，低畫質只留遠的。
        haze[2]!.visible = level !== 'low';
      },
    };
  },
} satisfies StageSetDef;
