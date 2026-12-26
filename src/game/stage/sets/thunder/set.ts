import { Color, MathUtils, type PerspectiveCamera, Scene, type ShaderMaterial, Vector4 } from 'three';
import { Air } from '../../air';
import { Brush } from '../../brush';
import { Dial } from '../../dial';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { type Card, peakCards, print, prints } from './cards';
import { deck, lower, mists, sunAt, vista } from './field';
import { eclipses, lit, type Mood, moods, shine } from './moods';
import { drops, gusts } from './wind';

// 暴風山巔：天鵬的戰場。做法和流沙遺跡同一套，不一樣的地方寫在 art/scenes/thunder/README.md。
// 角色站在 z=0 的岩台上，往 -z 依序是岩台、岩台的邊（約 -9.4）、雲海、掛著吊橋的尖峰；公尺為單位，角色約 2.4 高。

/** 立在岩台邊和兩側的尖岩、木樁、松。中央留空，看得到吊橋和雲海。 */
const behind: readonly Card[] = [
  { piece: 'needle', x: -14.6, z: -8.9, wide: 4.2 }, { piece: 'ledge', x: -11.4, z: -8.3, wide: 6.4 }, { piece: 'posts', x: -9.4, z: -8.6, wide: 3.1 }, { piece: 'rocks', x: -7.2, z: -9.0, wide: 2.6 }, { piece: 'grass', x: -8.6, z: -7.4, wide: 1.7 },
  { piece: 'needle', x: 14.6, z: -8.9, wide: 4.4, flip: true }, { piece: 'ledge', x: 12.0, z: -8.2, wide: 6.6, flip: true }, { piece: 'pine', x: 10.6, z: -8.8, wide: 3.6, flip: true }, { piece: 'rocks', x: 7.8, z: -9.0, wide: 2.8, flip: true }, { piece: 'grass', x: 9.0, z: -7.3, wide: 1.9, flip: true },
  { piece: 'slab', x: -3.6, z: -9.2, wide: 1.9 }, { piece: 'chip', x: 1.6, z: -9.2, wide: 1.2 }, { piece: 'slab', x: 4.6, z: -9.2, wide: 1.7, flip: true },
];
/** 岩台外面慢慢飄過去的雲：[這一團, 來回飄多遠, 多久來回一次（秒）]。 */
const clouds = [[{ piece: 'cloud', x: -7.5, z: -10.6, wide: 11, sink: .9 }, 2.2, 46], [{ piece: 'cloud', x: 7.5, z: -11.4, wide: 14, sink: 1.0, flip: true }, 2.8, 61]] as const satisfies readonly (readonly [Card, number, number])[];
/** 角色前方的小東西，手牌右側露出的地面看得到。 */
const before: readonly Card[] = [
  { piece: 'rocks', x: 8.7, z: 2.3, wide: 2.3 }, { piece: 'grass', x: 6.6, z: 3.8, wide: 1.2 }, { piece: 'chip', x: 5.9, z: 7.2, wide: .8, flip: true }, { piece: 'grass', x: -8.2, z: 3, wide: 1.6, flip: true }, { piece: 'chip', x: -4.9, z: 5.2, wide: .8 },
];
/** 遠方的雷輪流打的順序，和一道從最亮到看不見要幾秒。 */
const order = [0, 1, 0, 3, 2, 0, 1, 3] as const, fade = .62;

export default {
  assets: ['scenes/thunder-plate', 'scenes/thunder-props', 'scenes/thunder-mask'],
  async load(scope) {
    const [plate, rocks, mask] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), brush = scope.own(new Brush()), marks = scope.own(prints());
    const { uniforms } = air, time = uniforms.time, mood = new Dial<Mood>(moods[0]!), dark = new Dial<{ amount: number }>({ amount: 0 });
    const number = () => ({ value: 0 }), color = () => ({ value: new Color() });
    // 氣氛裡的每個數值都是同名的 uniform，所有材質共用同一份。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, typeof value === 'number' ? number() : color()])) as unknown as { [K in keyof Mood]: { value: Mood[K] } };
    const flow = number(), eclipse = number(), sun = sunAt.clone(), zap = new Vector4();
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, brush: { value: brush.texture }, prints: { value: marks.texture }, plate: { value: plate }, rocks: { value: rocks }, mask: { value: mask }, sunAt: { value: sun }, flow, eclipse, zap: { value: zap } };
    const far = vista(air, look), haze = mists(air, look), rain = drops(air, look), banks = clouds.map(([card]) => peakCards(air, look, [card], -4)), wind = gusts(air, look);
    scene.add(far, ...banks, deck(air, look), ...haze, peakCards(air, look, behind, -3), peakCards(air, look, before, 3), wind, rain);

    let form = 0, quiet = false, calm = false, wait = 1.6, turn = 0;
    const paint = () => {
      const { amount } = dark.now, now = lit(mood.now, amount);
      for (const [key, tone] of Object.entries(tones)) { const value = now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      eclipse.value = amount;
      // 減少動態：沒有橫掃的風，雨少一點、慢一點
      if (calm) { tones.gust.value = Math.min(tones.gust.value, .1); tones.rain.value *= .4; tones.pace.value = .5; }
      wind.visible = tones.gust.value > .15; rain.visible = tones.rain.value > .02;
      shine(air, now, amount);
    };
    /** 遠方的雷：一次只打一道，亮一下就慢慢暗掉。兩道之間至少隔兩秒，不會連著閃；減少動態時改成緩緩亮起、隔更久。 */
    const thunder = (delta: number) => {
      const share = calm ? delta / 1.8 : delta / fade;
      for (let i = 0; i < 4; i++) zap.setComponent(i, Math.max(0, zap.getComponent(i) - share * (.35 + zap.getComponent(i))));
      if ((wait -= delta) > 0) return;
      zap.setComponent(order[turn++ % order.length]!, tones.power.value * (calm ? .35 : 1));
      // 間隔長短交錯，不像節拍器
      wait = Math.max(2, (1 / Math.max(tones.bolts.value, .02)) * (.7 + .6 * (turn * .618034 % 1)) * (calm ? 2 : 1));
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
        thunder(delta);
        banks.forEach((bank, i) => { const [, far, long] = clouds[i]!; bank.position.x = far * Math.sin(now / long * Math.PI * 2); });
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
        rain.geometry.setDrawRange(0, { high: Infinity, mid: 6 * 160, low: 6 * 80 }[level]);
        wind.geometry.setDrawRange(0, { high: Infinity, mid: 6 * 10, low: 6 * 5 }[level]);
        haze[1]!.visible = level !== 'low';
      },
    };
  },
} satisfies StageSetDef;
