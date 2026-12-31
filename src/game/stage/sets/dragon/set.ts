import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial, Vector2 } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSet, StageSetDef } from '../../types';
import { type Card, cliffCards, print, prints } from './cards';
import { ground, hang, mists, vista } from './field';
import { disc, Moon } from './moon';
import { eclipses, light, lit, type Mood, moods } from './moods';
import { motes } from './motes';

// 月冠海崖：白龍的戰場。做法和永凍雪原同一套，不一樣的地方（單獨一層的月亮）寫在 art/scenes/dragon/README.md。
// 角色站在 z=0 的石灰岩平台上，往 -z 依序是平台、平台的邊（約 -9.4）、海、月光下的白色海崖；公尺為單位，角色約 2.4 高。

/** 立在平台邊和兩側的岩階、石塊、銀色的草。中央留空，看得到海和月光大道。 */
const behind: readonly Card[] = [
  { piece: 'ledge', x: -13.6, z: -8.6, wide: 6.6 }, { piece: 'rocks', x: -10.4, z: -8.9, wide: 2.8 }, { piece: 'grass', x: -8.4, z: -8.8, wide: 1.5 }, { piece: 'chip', x: -5.6, z: -9.2, wide: 1.0 }, { piece: 'grass', x: -4.6, z: -9.1, wide: 1.0, flip: true },
  { piece: 'ledge', x: 13.8, z: -8.4, wide: 7.0, flip: true }, { piece: 'rocks', x: 10.8, z: -8.7, wide: 3.0, flip: true }, { piece: 'grass', x: 9.0, z: -8.5, wide: 1.6, flip: true }, { piece: 'slab', x: 6.6, z: -9.1, wide: 1.6 }, { piece: 'grass', x: 5.4, z: -9.2, wide: 1.0 },
];
/** 角色前方的小東西，手牌右側露出的地面看得到。 */
const before: readonly Card[] = [
  { piece: 'rocks', x: 8.7, z: 2.3, wide: 2.0 }, { piece: 'grass', x: 6.7, z: 3.6, wide: 1.3 }, { piece: 'chip', x: 5.9, z: 7.2, wide: .8, flip: true }, { piece: 'grass', x: -8.2, z: 2.8, wide: 1.6, flip: true }, { piece: 'chip', x: -4.9, z: 5.2, wide: .8 },
];

/** 白龍的戰場多一顆可以打碎的月亮。 */
export interface MoonStage extends StageSet { readonly moon: Moon }

export default {
  assets: ['scenes/dragon-plate', 'scenes/dragon-moons', 'scenes/dragon-props'],
  async load(scope): Promise<MoonStage> {
    const [plate, moonArt, rocks] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), dark = new Dial<{ amount: number }>({ amount: 0 }), moon = new Moon();
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), drop = number(), seen = number(), open = number(), rays = number(), moonAt = { value: new Vector2() }, moonSize = { value: .07 };
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture }, plate: { value: plate }, rocks: { value: rocks }, moons: { value: moonArt }, moonAt, moonSize, flow, drop, seen, open, rays };
    const back = vista(air, look), haze = mists(air, look), dust = motes(air, look), face = disc(air, look, moon);
    scene.add(back, ground(air, look), face.mesh, ...haze, cliffCards(air, look, behind, -3), cliffCards(air, look, before, 3), dust);

    let form = 0, quiet = false, calm = false, shown: Mood = moods[0]!;
    const paint = () => {
      shown = lit(mood.now, dark.now.amount, eclipses[form]!);
      for (const [key, tone] of Object.entries(tones)) { const value = shown[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      // 減少動態：光點少一點、慢一點，月亮炸開時不射光
      if (calm) { tones.motes.value *= .5; tones.pace.value = Math.min(tones.pace.value, 1) * .5; }
      const { fall, here, burst } = moon.now;
      seen.value = here * (1 - fall) * (1 - .75 * burst); open.value = moon.now.open; rays.value = calm ? 0 : moon.now.rays;
      light(air, shown);
    };
    paint();
    return {
      scene, air, moon, sway: .10,
      room: { side: 1.4, up: .5, down: .6, near: 3.6 },
      shots: { battle: { at: [0, 1.7, 14], look: [0, -7.78, -86], fov: 34 } },
      enter(renderer) { brush.paint(renderer); print(renderer, marks, rocks!, [...behind, ...before]); },
      update(now: number, delta: number, camera: PerspectiveCamera) {
        time.value = now;
        mood.step(delta); dark.step(delta); moon.step(delta);
        paint();
        // 快慢會變，用累加的，換階段時從原來的位置接著走。
        flow.value += delta * tones.pace.value; drop.value += delta * tones.sink.value;
        back.position.copy(camera.position);
        const at = hang(shown, camera); moonAt.value.set(at.x, at.y); moonSize.value = at.size;
        face.place(camera, at);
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
        dust.geometry.setDrawRange(0, { high: Infinity, mid: 6 * 110, low: 6 * 60 }[level]);
        haze[1]!.visible = level !== 'low';
      },
    };
  },
} satisfies StageSetDef;
