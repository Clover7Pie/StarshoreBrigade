import { BoxGeometry, Color, CylinderGeometry, Group, type Material, MathUtils, Mesh, type Object3D, type PerspectiveCamera, Scene, type ShaderMaterial, Vector4 } from 'three';
import { Air } from '../../air';
import { Dial } from '../../dial';
import { InkKit } from '../../ink';
import type { Level } from '../../quality';
import type { StageSetDef } from '../../types';
import { farShore, townCards } from './cards';
import { castShade, ground, type Print } from './ground';
import { buildingIds, buildings, type Card, edge, lights, props, ship, shore, spotOn, terrace, terraceProps } from './layout';
import { gulls, halos, pages, petals, rain, smoke, sparks } from './life';
import { pointed } from './live';
import { type Mood, moods, shine } from './moods';
import { pennant, railing, surroundings } from './props';
import { sea } from './sea';
import { sky } from './sky';

// 星岸港：標題和港口共用。露台在後（z 大）、廣場在中、海在前（z 小），公尺為單位。
// 東西擺在哪寫在 layout.ts，天色寫在 moods.ts，做法寫在 art/scenes/harbor/README.md。
// 標題站在露台上看，港口站在廣場上看，走進建築時鏡頭推到那一棟前面。

export default {
  assets: ['title/sky', 'scenes/reef-sky-storm', 'scenes/harbor-town', 'scenes/harbor-shore'],
  async load(scope) {
    const [fair, dark, town, coast] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), { uniforms } = air, mood = new Dial<Mood>(moods[0]!), hot = new Vector4(), wander = { value: 0 };
    // 天色裡的每個數值都是同名的 uniform，所有材質共用同一份；光和空氣那份優先。
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, { value: typeof value === 'number' ? value : new Color() }])) as { [K in keyof Mood]: { value: Mood[K] } };
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, shadow: tones.shadow, wander, hot: { value: hot } };
    const paint = () => {
      for (const [key, tone] of Object.entries(tones)) { const value = mood.now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      shine(air, mood.now);
    };
    paint();
    /** 立體的小東西也吃同一份天色。 */
    const tint = <T extends Object3D>(root: T): T => {
      root.traverse(node => {
        const material = (node as Mesh).material as ShaderMaterial | undefined;
        if (!material?.uniforms) return;
        material.uniforms.land = tones.land; material.uniforms.haze = uniforms.haze;
        material.fragmentShader = material.fragmentShader.replace('uniform vec3 ', 'uniform vec3 land, ').replace('gl_FragColor = vec4(airy(', 'gl_FragColor = vec4(airy(land * ');
      });
      return root;
    };

    const heaven = sky(fair!, dark!, look), floor = ground(shore, edge, terrace, look), rails = tint(railing(shore)), cards = townCards(town!, look, [...Object.values(buildings), ...props]);
    scope.own(floor.shade);
    const casters = new Group().add(rails, cards), boat = new Group().add(townCards(town!, look, [{ ...ship, x: 0, z: 0, y: 0 }]));
    boat.position.set(ship.x, ship.y!, ship.z);
    const flags: Mesh[] = [];
    const flag = (parent: Object3D, color: string, [x, y, z]: readonly [number, number, number], long: number, tall: number) => {
      const mesh = tint(pennant(color, long, tall));
      mesh.position.set(x, y - tall * .5, z + .03);
      parent.add(mesh); flags.push(mesh);
    };
    const mast = (across: number, up: number) => spotOn({ ...ship, x: 0, z: 0, y: 0 } as Card, across, up);
    flag(scene, '#f0591c', spotOn(buildings.guild, .206, .975), 1.7, .72);
    flag(boat, '#1fb8a5', mast(.385, .985), 2.4, .9); flag(boat, '#ffb21f', mast(.678, .85), 1.9, .75);
    // 吊臂上吊著的木箱
    const hook = new Group(), rope = 2.1;
    hook.add(tint(new InkKit().add(new CylinderGeometry(.03, .03, rope, 6), '#d9b98a', { at: [0, -rope / 2, 0] }).add(new BoxGeometry(.8, .62, .6), '#b9763f', { at: [0, -rope - .34, 0], turn: [0, .3, 0] })
      .add(new BoxGeometry(.86, .1, .66), '#d99a5c', { at: [0, -rope - .08, 0], turn: [0, .3, 0] }).add(new BoxGeometry(.86, .1, .66), '#d99a5c', { at: [0, -rope - .6, 0], turn: [0, .3, 0] }).build()));
    hook.position.set(...spotOn(buildings.dock, .19, .80));
    const drops = rain(look);
    scene.add(heaven, sea(shore, look), farShore(coast!, look, [{ from: 0, to: .632, x: -96, z: -150, scale: 134 }, { from: .632, to: 1, x: 24, z: -150, scale: 134 }]), floor.group, casters, boat, hook, tint(surroundings(edge, terrace)), townCards(town!, look, terraceProps),
      halos(lights, look), smoke(look), sparks(look), pages(look), gulls(look), petals(look), drops);

    const prints: Print[] = [...Object.values(buildings), ...props].filter(({ id }) => id !== 'dock').map(({ x, z, wide, id }) => ({ x, z: z + .1, wide: wide * (id ? 1.04 : 1.1), deep: id ? .75 : .4, kind: 'foot' }));
    for (const { on, size, at } of lights) if (on !== ship && on.id !== 'dock') prints.push({ x: spotOn(on, ...at)[0], z: on.z + 1.2, wide: size * 3.2, deep: size * 1.3, kind: 'light' });
    const lit = Object.fromEntries(buildingIds.map(id => [id, 0])) as Record<typeof buildingIds[number], number>;
    let calm = false;
    return {
      scene, air, sway: .05,
      room: { side: 1.2, up: .4, down: .3, near: 2.5 },
      shots: {
        title: { at: [.28, 4.35, 17], look: [.28, 10.6, -83], fov: 36 },
        port: { at: [0, 1.8, 7.7], look: [0, -2.57, -92.3], fov: 36 },
        // 建築前面：畫面下方留給說明牌，所以建築往上擺
        guild: { at: [-7.2, 1.9, -1.4], look: [-9, 2.1, -13.5], fov: 36 },
        forge: { at: [-2.6, 1.6, -6.2], look: [-3.3, 1.5, -16], fov: 36 },
        codex: { at: [4.7, 1.9, -4.2], look: [5.7, 2, -15.4], fov: 36 },
        dock: { at: [9.6, 2, -5.4], look: [12.3, 2.1, -18], fov: 36 },
      },
      walks: {
        'title>port': { seconds: 3.4, step: .045, via: [
          { at: [-.62, 4.42, 14.9], look: [-1.5, 6.4, -85], fov: 37 },
          { at: [-.35, 4.3, 12.4], look: [0, -3, -87], fov: 38 },
          { at: [0, 2.9, 9.9], look: [0, -5.5, -90], fov: 37 },
        ] },
        'port>title': { seconds: 2.2, via: [
          { at: [0, 3.7, 11], look: [-.4, 0, -90], fov: 37 },
          { at: [-.5, 4.42, 14.2], look: [-.6, 7, -85], fov: 37 },
        ] },
        ...Object.fromEntries(buildingIds.flatMap(id => [['port>' + id, { seconds: 1.15 }], [id + '>port', { seconds: .95 }]])),
      },
      enter: renderer => castShade(renderer, floor.shade, casters, prints),
      update(time: number, delta: number, camera: PerspectiveCamera) {
        uniforms.time.value = time;
        mood.step(delta); paint();
        wander.value += delta * mood.now.drift;
        heaven.position.copy(camera.position);
        for (const mesh of flags) (mesh.material as Material as ShaderMaterial).uniforms.time!.value = time;
        const { wind } = mood.now;
        boat.position.y = ship.y! + .16 * wind * Math.sin(time * .9);
        boat.rotation.z = .017 * wind * Math.sin(time * .7);
        hook.rotation.z = .075 * wind * Math.sin(time * 1.25);
        buildingIds.forEach((id, i) => { lit[id] += ((pointed.at === id ? 1 : 0) - lit[id]) * Math.min(1, delta * 12); hot.setComponent(i, lit[id]); });
      },
      /** 天色：0 晴朗、1 黃昏、2 陰天、3 黑日、4 放晴。 */
      phase(form: number, seconds: number) { mood.turn(moods[MathUtils.clamp(Math.round(form), 0, moods.length - 1)]!, seconds); },
      tune(level: Level, still: boolean) {
        calm = still;
        drops.geometry.setDrawRange(0, { high: Infinity, mid: 900, low: 480 }[level]);
      },
      leave() { pointed.at = null; void calm; },
    };
  },
} satisfies StageSetDef;
