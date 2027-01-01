import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, moorCards, print, prints } from './cards';
import { deck, mist, vista } from './field';
import { type Mood, moods, orbs, shine, start } from './moods';
import { motes } from './motes';

// 黯月荒原：蝕日魔狼的戰場，最後一戰。做法寫在 art/scenes/eclipse/README.md。
// 角色站在 z=0 的石板地上，往 -z 依序是石板地、它的邊（約 -9.4）、長草、三塊石碑和地平線；公尺為單位，角色約 2.4 高。
// 每一階有日蝕、月蝕兩種光色。`eclipse(1)` 換成月蝕、`eclipse(0)` 換成日蝕：天空、地面、角色身上的光和天體同一拍一起換，天上永遠只有一顆天體。

/** 立在石板地邊上和兩側的長草、石塊。中央留空，看得到天體。 */
const behind: readonly Card[] = [
  ...[-15.4, -13.2, -11.1, -9.3, -7.4, -5.2, -3.1, .9, 3.2, 5.4, 7.2, 9.1, 11, 13.1, 15.2].map((x, i): Card => ({ piece: 'grass', x, z: -9.2 + (i % 3) * .22, wide: 2 + (i * 7 % 5) * .22, flip: i % 2 === 0 })),
  { piece: 'rocks', x: -12.2, z: -8.7, wide: 3 }, { piece: 'rocks', x: 11.9, z: -8.6, wide: 3.4, flip: true }, { piece: 'slab', x: -8.2, z: -8.4, wide: 1.8, lift: 1.5 }, { piece: 'slab', x: 8.7, z: -8.5, wide: 2, flip: true, lift: 2.1 }, { piece: 'chip', x: -5.6, z: -8.9, wide: 1.1, lift: 2.4 }, { piece: 'chip', x: 6.4, z: -8.9, wide: 1.2, lift: 3 }, { piece: 'rocks', x: -10.6, z: -8, wide: 1.5, flip: true, lift: 2.8 },
];
/** 角色前方的小東西，手牌右側露出的地面看得到。 */
const before: readonly Card[] = [
  { piece: 'rocks', x: 8.7, z: 2.3, wide: 2.1 }, { piece: 'grass', x: 6.9, z: 3.8, wide: 1.5 }, { piece: 'grass', x: 9.9, z: 2.7, wide: 1.9, flip: true }, { piece: 'chip', x: 5.9, z: 7.2, wide: .8, flip: true }, { piece: 'grass', x: -8.2, z: 3, wide: 1.8, flip: true }, { piece: 'chip', x: -4.9, z: 5.2, wide: .8 }, { piece: 'grass', x: -6.9, z: 2.2, wide: 1.4 },
];

export default {
  assets: ['scenes/eclipse-plate', 'scenes/eclipse-mask', 'scenes/eclipse-orbs', 'scenes/eclipse-props'],
  async load(scope) {
    const [plate, mask, heavens, props] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints()), { uniforms } = air, mood = new Dial<Mood>(start);
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。half 在著色器裡是保留字。
    const tones = Object.fromEntries(Object.entries(start).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), kind = number(), cold = number(), turn = number(), show = number(), pulse = number(), rise = number();
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], half_: tones.half, ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture }, plate: { value: plate }, mask: { value: mask }, orbs: { value: heavens }, props: { value: props }, flow, orbKind: kind, orbCold: cold, orbTurn: turn, orbShow: show, orbUp: rise, pulse };
    const far = vista(air, look), haze = mist(air, look), dust = motes(air, look);
    scene.add(far, deck(air, look), haze, moorCards(air, look, behind, -3), moorCards(air, look, before, 3), dust);

    let form = 0, moon = 0, calm = false;
    /** 天體正在換：從哪一顆換到哪一顆、換到幾成、要多久。 */
    let change: { readonly from: number; readonly to: number; readonly seconds: number; readonly wave: boolean; at: number } | null = null;
    /** 日月合一轉到哪裡（弧度）：換波時順著同一個方向再轉半圈。冷光掃到幾成。 */
    let aim = 0, spun = 0, tint = 0;
    const paint = () => {
      const { now } = mood;
      for (const [key, tone] of Object.entries(tones)) { const value = now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      const { at = 1, from = kind.value, to = kind.value } = change ?? {}, swap = from !== to;
      // 換一顆時，舊的先落到地平線下，新的再升上來
      const sunk = swap ? at < .42 ? (at / .42) ** 2 : at < .5 ? 1 : (1 - (at - .5) / .5) ** 2 : 0;
      kind.value = swap && at < .46 ? from : to;
      show.value = 1 - .75 * sunk; rise.value = now.orbUp - sunk * (now.orbUp + now.orbR * 1.15);
      cold.value = tint; turn.value = spun; pulse.value = change?.wave && !calm ? Math.min(1, at) * .999 : 0;
      if (calm) { tones.seeds.value *= .3; tones.sparks.value *= .4; tones.pace.value = .5; }
      shine(air, now);
    };
    const go = (seconds: number, wave: boolean) => {
      const to = orbs[form]![moon]!, from = change ? change.at < .46 ? change.from : change.to : kind.value;
      mood.turn(moods[form]![moon]!, seconds);
      // 半圈半圈往同一個方向轉；月蝕時停在奇數個半圈
      while ((Math.round(aim / Math.PI) % 2 === 1) !== (moon === 1)) aim += Math.PI;
      if (seconds <= 0) { change = null; kind.value = to; spun = aim; tint = moon; } else change = { from, to, seconds, wave, at: 0 };
      if (seconds <= 0) paint();
    };
    kind.value = orbs[0][0]; paint();
    return {
      scene, air, sway: .10,
      room: { side: 1.4, up: .5, down: .6, near: 3.6 },
      shots: { battle: { at: [0, 1.7, 14], look: [0, -7.78, -86], fov: 34 } },
      enter(renderer) { brush.paint(renderer); print(renderer, marks, props!, [...behind.filter(({ lift }) => !lift), ...before]); },
      update(now: number, delta: number, camera: PerspectiveCamera) {
        uniforms.time.value = now;
        mood.step(delta);
        if (change) {
          change.at += delta / change.seconds;
          const left = Math.max(1e-3, (1 - change.at) * change.seconds + delta), step = Math.min(1, delta / left * 1.6);
          spun += (aim - spun) * step; tint += (moon - tint) * step;
          if (change.at >= 1) { kind.value = change.to; change = null; spun = aim; tint = moon; }
        }
        paint();
        // 快慢會變，用累加的，換階段時從原來的位置接著走。
        flow.value += delta * tones.pace.value;
        far.position.copy(camera.position);
      },
      phase(to: number, seconds: number) { const next = MathUtils.clamp(Math.round(to), 0, 3); if (next === form && seconds > 0) return; form = next; go(seconds, seconds > 0); },
      /** 這個戰場的「蝕」是哪一種天象：0 日蝕、1 月蝕。 */
      eclipse(amount: number | null, seconds: number) { const next = (amount ?? 0) >= .5 ? 1 : 0; if (next === moon && seconds > 0) return; moon = next; go(seconds, seconds > 0); },
      tune(level: Level, still: boolean) {
        calm = still;
        dust.geometry.setDrawRange(0, { high: Infinity, mid: 6 * 70, low: 6 * 35 }[level]);
        haze.visible = level !== 'low';
      },
    };
  },
} satisfies StageSetDef;
