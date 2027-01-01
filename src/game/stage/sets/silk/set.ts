import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, caveCards, print, prints } from './cards';
import { spores, strands } from './drift';
import { floor, lower, mists, sunAt, vista } from './field';
import { eclipses, lit, type Mood, moods, shine } from './moods';

// 地底洞窟：蛛后的戰場。做法和赤礁淺灘同一套，步驟寫在 art/scenes/reef/README.md，這裡的拆圖方式寫在 art/scenes/silk/README.md。
// 角色站在 z=0，往 -z 依序是石板地、矮石脊（約 -9.4）、大菌菇和亮霧；公尺為單位，角色約 2.4 高。

/** 立在石板邊和兩側的岩柱、菌菇、石塊，還有掛在洞頂的絲和鐘乳石。中央和日蝕前面留空。 */
const behind: readonly Card[] = [
  { piece: 'pillar', x: -15.0, z: -8.6, wide: 5.6 }, { piece: 'mushroom', x: -11.2, z: -8.0, wide: 3.0 }, { piece: 'rocks', x: -9.6, z: -8.4, wide: 3.0 }, { piece: 'lamps', x: -12.8, z: -7.2, wide: 1.9 }, { piece: 'ridge', x: -4.8, z: -9.2, wide: 5.2 },
  { piece: 'pillar', x: 15.2, z: -8.4, wide: 5.6, flip: true }, { piece: 'rocks', x: 11.8, z: -7.8, wide: 3.0, flip: true }, { piece: 'lamps', x: 10.2, z: -7.4, wide: 1.5, flip: true }, { piece: 'ridge', x: 5.6, z: -9.2, wide: 5.6, flip: true }, { piece: 'stones', x: 1.4, z: -9.1, wide: 1.1 },
  { piece: 'garland', x: -9.4, z: -8.7, wide: 4.6, hang: 6.5 }, { piece: 'garland', x: 12.0, z: -8.0, wide: 4.2, hang: 6.3, flip: true }, { piece: 'spike', x: -6.6, z: -8.9, wide: 2.8, hang: 9.6 }, { piece: 'spike', x: 9.4, z: -8.8, wide: 2.6, hang: 9.4, flip: true },
];
/** 角色前方的小東西，手牌右側露出的地面看得到。 */
const before: readonly Card[] = [
  { piece: 'lamps', x: 8.7, z: 2.4, wide: 1.6 }, { piece: 'stones', x: 6.4, z: 3.8, wide: .9 }, { piece: 'stones', x: 5.9, z: 7.2, wide: .7, flip: true }, { piece: 'rocks', x: -8.6, z: 3, wide: 2.2 }, { piece: 'stones', x: -4.9, z: 5.2, wide: .7, flip: true },
];

export default {
  assets: ['scenes/silk-plate', 'scenes/silk-props', 'scenes/silk-mask'],
  async load(scope) {
    const [plate, rocks, mask] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), sky = new Dial<{ dark: number; open: number }>({ dark: 0, open: 0 });
    const number = (value = 0) => ({ value }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), eclipse = number(), open = number(), swing = number(1), sun = sunAt.clone();
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture }, plate: { value: plate }, rocks: { value: rocks }, mask: { value: mask }, sunAt: { value: sun }, flow, eclipse, open, swing };
    const far = vista(air, look), haze = mists(air, look), dust = spores(air, look);
    scene.add(far, floor(air, look), ...haze, caveCards(air, look, behind, -3), strands(air, look), caveCards(air, look, before, 3), dust);

    let form = 0, quiet: number | null = null, broken = 0, calm = false;
    /** 洞頂裂開以後不會自己長回去：打贏時月亮移開，天光從破口照進來。 */
    const turn = (seconds: number) => sky.turn({ dark: quiet ?? eclipses[form]!, open: Math.max(broken, quiet ?? 0) }, seconds);
    const paint = () => {
      const { dark, open: wide } = sky.now, now = lit(mood.now, dark);
      for (const [key, tone] of Object.entries(tones)) { const value = now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      eclipse.value = dark; open.value = wide;
      // 減少動態：菌菇不一亮一暗，絲不晃，孢子少一點、慢一點
      if (calm) { tones.breath.value = 0; tones.spores.value *= .5; tones.pace.value = Math.min(tones.pace.value, 1) * .4; }
      shine(air, now, dark);
    };
    paint();
    return {
      scene, air, sway: .10,
      room: { side: 1.4, up: .5, down: .6, near: 3.6 },
      shots: { battle: { at: [0, 1.7, 14], look: [0, -7.78, -86], fov: 34 } },
      enter(renderer) { brush.paint(renderer); print(renderer, marks, rocks!, [...behind, ...before]); },
      update(now: number, delta: number, camera: PerspectiveCamera) {
        time.value = calm ? 0 : now;
        mood.step(delta); sky.step(delta);
        paint();
        // 快慢會變，用累加的，換階段時從原來的位置接著走。
        flow.value += delta * tones.pace.value;
        far.position.copy(camera.position); lower(sun, camera);
      },
      phase(to: number, seconds: number) {
        form = MathUtils.clamp(Math.round(to), 0, 3);
        broken = form === 3 || seconds > 0 && broken ? 1 : 0;
        mood.turn(moods[form]!, seconds);
        turn(seconds);
      },
      eclipse(amount: number | null, seconds: number) {
        quiet = amount === null ? null : MathUtils.clamp(amount, 0, 1);
        turn(seconds);
      },
      tune(level: Level, still: boolean) {
        calm = still; swing.value = still ? 0 : 1;
        dust.geometry.setDrawRange(0, { high: Infinity, mid: 6 * 110, low: 6 * 55 }[level]);
        haze[1]!.visible = level !== 'low';
      },
    };
  },
} satisfies StageSetDef;
