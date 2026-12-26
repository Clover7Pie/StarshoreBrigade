import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, print, prints, sandCards } from './cards';
import { court, lower, mists, sunAt, vista } from './field';
import { eclipses, lit, type Mood, moods, shine } from './moods';
import { grains, gusts } from './wind';

// 流沙遺跡：帝蠍的戰場。做法和赤礁淺灘同一套，步驟寫在 art/scenes/reef/README.md，這裡的拆圖方式寫在 art/scenes/sand/README.md。
// 角色站在 z=0，往 -z 依序是石板廣場、沙堆的邊（約 -9.4）、神殿和崖壁；公尺為單位，角色約 2.4 高。

/** 立在廣場邊和兩側的石柱、方尖碑、斷牆、石像。中央和沙瀑前面留空。 */
const behind: readonly Card[] = [
  { piece: 'column', x: -14.0, z: -8.9, wide: 2.0 }, { piece: 'wall', x: -11.6, z: -9.2, wide: 5.4 }, { piece: 'blocks', x: -10.2, z: -7.9, wide: 2.4 }, { piece: 'dune', x: -8.2, z: -9.0, wide: 5.2 },
  { piece: 'obelisk', x: 13.4, z: -8.9, wide: 1.7, flip: true }, { piece: 'column', x: 11.0, z: -8.6, wide: 1.7 }, { piece: 'wall', x: 13.2, z: -8.2, wide: 5.0, flip: true }, { piece: 'paw', x: 10.4, z: -7.5, wide: 2.9, flip: true },
  { piece: 'stones', x: -4.8, z: -9.1, wide: 1.8 }, { piece: 'dune', x: 3.4, z: -9.3, wide: 6.4, flip: true }, { piece: 'blocks', x: 7.6, z: -8.8, wide: 2.2, flip: true }, { piece: 'stones', x: 1.0, z: -9.1, wide: 1.3 },
];
/** 角色前方的小東西，手牌右側露出的地面看得到。 */
const before: readonly Card[] = [
  { piece: 'drum', x: 8.7, z: 2.3, wide: 2.1 }, { piece: 'stones', x: 6.5, z: 3.8, wide: 1.1 }, { piece: 'stones', x: 5.9, z: 7.2, wide: .9, flip: true }, { piece: 'blocks', x: -8.4, z: 3, wide: 2.1 }, { piece: 'stones', x: -4.9, z: 5.2, wide: .8, flip: true },
];

export default {
  assets: ['scenes/sand-plate', 'scenes/sand-props', 'scenes/sand-mask'],
  async load(scope) {
    const [plate, rocks, mask] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), dark = new Dial<{ amount: number }>({ amount: 0 });
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), eclipse = number(), sun = sunAt.clone();
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture }, plate: { value: plate }, rocks: { value: rocks }, mask: { value: mask }, sunAt: { value: sun }, flow, eclipse };
    const far = vista(air, look), haze = mists(air, look), dust = grains(air, look), wind = gusts(air, look);
    scene.add(far, court(air, look), ...haze, sandCards(air, look, behind, -3), sandCards(air, look, before, 3), wind, dust);

    let form = 0, quiet = false, calm = false;
    const paint = () => {
      const { amount } = dark.now, now = lit(mood.now, amount);
      for (const [key, tone] of Object.entries(tones)) { const value = now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      eclipse.value = amount;
      // 減少動態：不要整片橫掃的風，飛沙也少一點、慢一點
      if (calm) { tones.gust.value = 0; tones.sparks.value *= .5; tones.pace.value = Math.min(tones.pace.value, 1) * .5; }
      wind.visible = tones.gust.value > .02;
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
        far.position.copy(camera.position); lower(sun, camera);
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
        dust.geometry.setDrawRange(0, { high: Infinity, mid: 6 * 150, low: 6 * 80 }[level]);
        wind.geometry.setDrawRange(0, { high: Infinity, mid: 6 * 10, low: 6 * 5 }[level]);
        haze[1]!.visible = level !== 'low';
      },
    };
  },
} satisfies StageSetDef;
