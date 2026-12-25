import { BoxGeometry, Color, CylinderGeometry, Group, MathUtils, Mesh, PlaneGeometry, type PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, Vector4 } from 'three';
import { Air } from '../../stage/air';
import { Dial } from '../../stage/dial';
import { InkKit } from '../../stage/ink';
import { noise } from '../../stage/noise';
import { farShore, townCards } from '../../stage/sets/harbor/cards';
import { type Mood, moods, shine } from '../../stage/sets/harbor/moods';
import { pennant } from '../../stage/sets/harbor/props';
import { sea } from '../../stage/sets/harbor/sea';
import { sky } from '../../stage/sets/harbor/sky';
import type { StageSetDef } from '../../stage/types';
import { dials, shot } from './deck';

// 登船甲板：隊伍站成一排，後面是船舷、海和星岸港。天空、海和對岸用港口那一套，甲板、船舷、帆和彩旗用程式畫。

/** 船舷在 z 多少、甲板離海面多高。 */
const rail = -3.1, above = 2.3;
const wood = '#b9763f', dark = '#8a4f2c', brass = '#f2b637', rope = '#ecd3a0';

/** 甲板：長木板往海的方向收，四個站位各嵌一塊黃銅羅盤。 */
function planks(look: ShaderMaterial['uniforms'], spots: readonly Vector4[]) {
  const mesh = new Mesh(new PlaneGeometry(60, 14).rotateX(-Math.PI / 2).translate(0, 0, rail + 7), new ShaderMaterial({
    uniforms: { ...look, spots: { value: spots } },
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform vec4 spots[4]; uniform vec3 land, shade; uniform float time; varying vec3 vAt; ${noise}
      float line(float d, float w) { float e = fwidth(d); return 1. - smoothstep(w, w + e * 1.4, abs(d)); }
      void main() {
        vec2 p = vAt.xz; float wide = .46, lane = floor(p.x / wide), across = fract(p.x / wide);
        // 每條木板的接縫錯開
        float shift = hash(vec2(lane, 3.)) * 3.4, along = (p.y + shift) / 3.4, piece = floor(along), tone = hash(vec2(lane, piece + 7.));
        vec3 c = mix(vec3(.62, .315, .125), vec3(.80, .455, .205), tone);
        float grain = noise(vec2(p.x * 17. + tone * 40., p.y * 1.1 + tone * 9.));
        c *= .93 + .13 * smoothstep(.35, .6, grain); c = mix(c, c * 1.13 + vec3(.03, .015, 0.), smoothstep(.62, .68, noise(vec2(p.x * 5., p.y * .55 + tone * 20.))));
        float seam = max(line(min(across, 1. - across) * wide, .011), line(min(fract(along), 1. - fract(along)) * 3.4, .010));
        c = mix(c, vec3(.20, .075, .07), seam * .82);
        c = mix(c, c * 1.22, smoothstep(.045, .02, across * wide) * (1. - seam) * .6);
        // 羅盤
        for (int i = 0; i < 4; i++) {
          vec2 q = p - spots[i].xy; float r = length(q) / .43, a = atan(q.y, q.x); if (r > 1.9) continue;
          float state = spots[i].z, lit = spots[i].w, e = fwidth(r) * 1.3, disc = 1. - smoothstep(1. - e, 1., r);
          float ray = abs(fract(a / 1.5708 + .5) - .5) * 1.5708, star = smoothstep(e * 1.6, 0., r * (.38 + ray * 1.5) - .29), small = abs(fract(a / 1.5708) - .5) * 1.5708, half_ = smoothstep(e * 1.6, 0., r * (.38 + small * 1.9) - .19);
          vec3 metal = mix(vec3(.05, .09, .30), vec3(.88, .52, .10), smoothstep(.80 - e, .80, r)); metal = mix(metal, vec3(.62, .36, .08), half_); metal = mix(metal, vec3(1., .80, .30), star);
          metal = mix(metal, vec3(.12, .05, .08), max(line((r - .97), .028), line(r - .81, .02)));
          metal = mix(vec3(dot(metal, vec3(.3, .5, .2))) * vec3(.62, .52, .56), metal, state);
          c = mix(c, metal, disc);
          float halo = exp(-pow((r - 1.02) / .20, 2.)), pulse = .82 + .18 * sin(time * 4.);
          c += lit * (halo * vec3(1., .78, .28) * 1.25 * pulse + disc * vec3(.35, .24, .07));
        }
        // 船舷下和靠近鏡頭的地方暗一點
        c = mix(c, c * shade * .8, smoothstep(${(rail + 1.1).toFixed(2)}, ${rail.toFixed(2)}, p.y) * .75);
        c *= mix(1., .72, smoothstep(1.2, 4.2, p.y));
        gl_FragColor = vec4(c * land, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -4;
  return mesh;
}

/** 主帆：掛在後上方，只看得到下緣。 */
function sail(look: ShaderMaterial['uniforms'], wide: number, tall: number) {
  const mesh = new Mesh(new PlaneGeometry(wide, tall, 24, 8), new ShaderMaterial({
    uniforms: look, transparent: true,
    vertexShader: `uniform float time, wind; varying vec2 vAt; varying float vFold;
      void main() { vAt = uv; vec3 p = position; float loose = 1. - uv.y; vFold = sin(uv.x * 9. + time * 1.1) * loose;
        p.y += .34 * pow(abs(uv.x * 2. - 1.), 2.) * -loose + .05 * wind * sin(time * 1.3 + uv.x * 5.) * loose; p.z += .25 * vFold * wind; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 land; varying vec2 vAt; varying float vFold; ${noise}
      void main() {
        vec3 c = mix(vec3(.96, .87, .68), vec3(1., .97, .88), smoothstep(.2, .8, vAt.y + .18 * vFold));
        float seam = abs(fract(vAt.x * 7.) - .5); c = mix(c, c * vec3(.86, .74, .62), smoothstep(.482, .492, seam));
        c = mix(c, vec3(.10, .15, .50), smoothstep(.085, .075, vAt.y)); c *= .93 + .10 * vFold;
        float rim = min(min(vAt.x, 1. - vAt.x) * ${wide.toFixed(1)}, min(vAt.y, 1. - vAt.y) * ${tall.toFixed(1)}); c = mix(vec3(.16, .07, .10), c, smoothstep(.012, .03, rim));
        gl_FragColor = vec4(c * land, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -3;
  return mesh;
}

/** 燈籠的光暈。 */
function glow(x: number, y: number, z: number, size: number, look: ShaderMaterial['uniforms']) {
  const mesh = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, blending: 2,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float lamps, time; varying vec2 vAt; void main() { float d = max(0., 1. - length(vAt)); gl_FragColor = vec4(vec3(1., .62, .22) * d * d * (.25 + lamps * .8) * (.94 + .06 * sin(time * 6.)), 1.); }',
  }));
  mesh.position.set(x, y, z); mesh.renderOrder = -1;
  return mesh;
}

export default {
  assets: ['title/sky', 'scenes/reef-sky-storm', 'scenes/harbor-town', 'scenes/harbor-shore'],
  async load(scope) {
    const [fair, stormy, town, coast] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), { uniforms } = air, mood = new Dial<Mood>(moods[0]!), wander = { value: 0 }, spots = dials.map(() => new Vector4());
    const tones = Object.fromEntries(Object.entries(moods[0]!).map(([key, value]) => [key, { value: typeof value === 'number' ? value : new Color() }])) as { [K in keyof Mood]: { value: Mood[K] } };
    const look: ShaderMaterial['uniforms'] = { ...tones as unknown as ShaderMaterial['uniforms'], ...uniforms, shadow: tones.shadow, wander, hot: { value: new Vector4() } };
    const paint = () => {
      for (const [key, tone] of Object.entries(tones)) { const value = mood.now[key as keyof Mood]!; if (typeof value === 'number') tone.value = value as never; else (tone.value as Color).copy(value as Color); }
      shine(air, mood.now);
    };
    paint();
    const tint = <T extends Group | Mesh>(root: T): T => {
      root.traverse(node => {
        const material = (node as Mesh).material as ShaderMaterial | undefined;
        if (!material?.uniforms) return;
        material.uniforms.land = tones.land; material.uniforms.haze = uniforms.haze;
        material.fragmentShader = material.fragmentShader.replace('uniform vec3 ', 'uniform vec3 land, ').replace('gl_FragColor = vec4(airy(', 'gl_FragColor = vec4(airy(land * ');
      });
      return root;
    };

    // 船舷：扶手、圓柱和上緣的銅釘
    const kit = new InkKit();
    kit.add(new BoxGeometry(40, .13, .34), '#d99a5c', { at: [0, .98, rail] }).add(new BoxGeometry(40, .16, .2), dark, { at: [0, .08, rail] }).add(new BoxGeometry(40, .07, .12), wood, { at: [0, .74, rail] });
    for (let i = -30; i <= 30; i++) {
      const x = i * .52, post = i % 6 === 0;
      if (post) kit.add(new BoxGeometry(.24, 1.16, .26), wood, { at: [x, .58, rail] }).add(new SphereGeometry(.13, 10, 8), brass, { at: [x, 1.24, rail] });
      else kit.add(new CylinderGeometry(.045, .045, .3, 8), wood, { at: [x, .24, rail] }).add(new SphereGeometry(.085, 8, 6), '#d99a5c', { at: [x, .42, rail], size: [1, 1.25, 1] }).add(new CylinderGeometry(.045, .045, .22, 8), wood, { at: [x, .6, rail] });
    }
    // 兩根桅杆、帆桁和繩梯
    const masts = [-4.9, 4.9] as const;
    for (const x of masts) {
      kit.add(new CylinderGeometry(.15, .19, 9, 12), '#a8683a', { at: [x, 4.5, rail + .55] });
      for (const y of [.55, 2.2]) kit.add(new CylinderGeometry(.21, .21, .14, 12), brass, { at: [x, y, rail + .55] });
      // 掛燈的鐵臂
      const to = -Math.sign(x);
      kit.add(new BoxGeometry(.6, .05, .05), '#3d4468', { at: [x + to * .4, 2.75, rail + .55] }).add(new CylinderGeometry(.11, .13, .26, 8), '#ffe9a0', { at: [x + to * .66, 2.45, rail + .55] })
        .add(new CylinderGeometry(.03, .15, .1, 8), '#3d4468', { at: [x + to * .66, 2.63, rail + .55] }).add(new CylinderGeometry(.14, .14, .05, 8), '#3d4468', { at: [x + to * .66, 2.3, rail + .55] });
    }
    kit.add(new CylinderGeometry(.09, .09, 11, 10).rotateZ(Math.PI / 2), '#a8683a', { at: [0, 4.75, rail + .5] });
    // 捲好的纜繩
    for (const [x, z] of [[-3.9, -2.2], [3.7, -2.35]] as const) for (let i = 0; i < 4; i++) kit.add(new CylinderGeometry(.34 - i * .035, .34 - i * .035, .085, 16), i % 2 ? rope : '#d8b67c', { at: [x, .045 + i * .085, z] });

    const canvas = sail(look, 5.2, 2.15);
    canvas.position.set(0, 4.3, rail + .42);
    const flags = [] as Mesh[], line = new Group();
    // 兩根桅杆之間的一串彩旗
    const colors = ['#f0591c', '#ffce1f', '#1fb8a5', '#5f7df0'], many = 15;
    const string = new InkKit();
    for (let i = 0; i < many; i++) {
      const t = (i + .5) / many, x = MathUtils.lerp(masts[0], masts[1], t), y = 3.08 - 1.25 * 4 * t * (1 - t) * .32;
      const flag = tint(pennant(colors[i % colors.length]!, .34, .26));
      flag.position.set(x, y, rail + .8); flag.rotation.z = -Math.PI / 2;
      line.add(flag); flags.push(flag);
      string.add(new BoxGeometry(9.8 / many * 1.01, .022, .022), rope, { at: [x, y, rail + .8], turn: [0, 0, Math.atan(-1.25 * .32 * 4 * (1 - 2 * t) / 9.8)] });
    }
    line.add(tint(string.build()));

    const heaven = sky(fair!, stormy!, look), water = sea(rail - 1, look), shoreline = farShore(coast!, look, [{ from: 0, to: .632, x: -74, z: -120, scale: 118 }, { from: .632, to: 1, x: 18, z: -120, scale: 118 }]);
    water.position.y = -above; shoreline.position.y = 1.1 - above;
    const boat = new Group().add(townCards(town!, look, [{ piece: 'ship', x: 0, z: 0, y: 0, wide: 9 }]));
    boat.position.set(-9.5, -above - .9, -26);
    scene.add(heaven, water, shoreline, boat, planks(look, spots), tint(kit.build()), canvas, line, ...masts.map(x => glow(x - Math.sign(x) * .66, 2.45, rail + .7, 1.7, look)));
    return {
      scene, air, sway: .035,
      room: { side: 1, up: .4, down: .3, near: 2 },
      shots: { crew: shot },
      update(time: number, delta: number, camera: PerspectiveCamera) {
        uniforms.time.value = time;
        mood.step(delta); paint();
        wander.value += delta * mood.now.drift;
        heaven.position.copy(camera.position);
        for (const mesh of flags) (mesh.material as unknown as ShaderMaterial).uniforms.time!.value = time + mesh.position.x;
        dials.forEach(({ x, z, open, chosen, aimed }, i) => { const spot = spots[i]!, near = Math.min(1, delta * 9); spot.set(x, z, spot.z + (open - spot.z) * near, spot.w + (Math.max(chosen, aimed * 1.6) - spot.w) * near); });
        // 對面的船跟著浪起伏
        const { wind } = mood.now;
        boat.position.y = -above - .9 + .14 * wind * Math.sin(time * .9); boat.rotation.z = .018 * wind * Math.sin(time * .7);
      },
      phase(form: number, seconds: number) { mood.turn(moods[MathUtils.clamp(Math.round(form), 0, moods.length - 1)]!, seconds); },
    };
  },
} satisfies StageSetDef;
