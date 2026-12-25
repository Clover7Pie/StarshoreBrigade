import { AdditiveBlending, type BufferGeometry, Color, Group, InstancedBufferAttribute, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial } from 'three';
import { crystalLight, crystalShape } from './crystal';
import { light, noise, quads } from './set';
import { type Frame, beats } from './timeline';
import type { Show, Tone } from './types';

/** 每種屬性的光：主色、深色，還有光點是什麼形狀（0 星芒、1 雪花、2 火星、3 月牙）。 */
const tones: Readonly<Record<Tone, { readonly main: string; readonly deep: string; readonly kind: number; readonly points: number }>> = {
  ice: { main: '#7ed2ff', deep: '#2f6cff', kind: 1, points: 6 },
  thunder: { main: '#ffe25a', deep: '#ff8f1c', kind: 0, points: 5 },
  fire: { main: '#ffab4d', deep: '#ff3d1f', kind: 2, points: 8 },
  dark: { main: '#c08cff', deep: '#6a1fd0', kind: 3, points: 7 },
};
/** 有星等時，爆發前的光先透露幾顆星。 */
const omens = { 3: '#7fc4ff', 4: '#c88bff', 5: '#ffd45c' } as const;

const flat = 'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const out = '#include <colorspace_fragment>';
const pseudo = (i: number, k: number) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453 % 1 + 1) % 1;

/**
 * 召喚的光：流星、魔法陣、光柱、水晶、飛散的光點和白光。每一格照 `frameAt` 算好的數字擺，
 * 所以跳到哪一秒都是同一個樣子。
 */
export class Rite {
  readonly root = new Group();
  /** 跟著中心走的東西。 */
  private readonly core = new Group();
  private readonly own;
  private readonly main: Color; private readonly omen: Color;
  private readonly made: { mesh: Mesh<BufferGeometry, ShaderMaterial>; on(frame: Frame): boolean }[] = [];

  constructor({ tone, rarity }: Pick<Show, 'tone' | 'rarity'>) {
    const { main, deep, kind, points } = tones[tone];
    this.main = new Color(main); this.omen = new Color(rarity ? omens[rarity] : main);
    this.own = {
      time: { value: 0 }, color: { value: this.main.clone() }, deep: { value: new Color(deep) }, points: { value: points }, kind: { value: kind },
      drawn: { value: 0 }, glow: { value: 0 }, star: { value: 0 }, gather: { value: 0 }, wide: { value: 0 }, beam: { value: 0 }, grow: { value: 0 }, crown: { value: 0 }, since: { value: -1 }, rays: { value: 0 }, white: { value: 0 },
    };
    this.root.add(this.core);
    this.rays(); this.circle(); this.shock(); this.crystals(); this.pillar(); this.sparks(); this.meteor(); this.veil();
  }

  private add(geometry: BufferGeometry, vertexShader: string, fragmentShader: string, order: number, on: (frame: Frame) => boolean, { solid = false, loose = false } = {}) {
    const mesh = new Mesh(geometry, new ShaderMaterial({ uniforms: this.own, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: false, blending: solid ? NormalBlending : AdditiveBlending, side: solid && !loose ? 0 : 2 }));
    mesh.renderOrder = order; mesh.frustumCulled = false;
    (loose ? this.root : this.core).add(mesh);
    this.made.push({ mesh, on });
    return mesh;
  }

  private circle() {
    this.add(new PlaneGeometry(9.6, 9.6).rotateX(-Math.PI / 2).translate(0, .02, 0), flat, `uniform float time, drawn, glow, points, since; uniform vec3 color, deep; varying vec2 vAt; ${noise}
      const float TAU = 6.28318;
      /** 半徑 r 的一圈線，照角度慢慢畫出來，筆頭最亮。 */
      float line(float d, float a, float r, float w, float from, float turn) {
        float k = clamp((drawn - from) / .45, 0., 1.), at = fract(a / TAU + turn), body = step(at, k), tip = (k < 1. && k > 0.) ? exp(-abs(at - k) * 60.) * 2.5 : 0.;
        float px = fwidth(d); return (smoothstep(w + px, w - px, abs(d - r)) + .30 * exp(-abs(d - r) * 42.)) * (body + tip);
      }
      float part(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
      /** 看起來像文字的符號：左右對稱的小格子，每格長得不一樣。 */
      float rune(vec2 f, float id) {
        vec2 q = vec2(abs(f.x - .5) * 2., f.y); if (q.x > .78 || q.y < .14 || q.y > .86) return 0.;
        vec2 c = floor(vec2(q.x / .26, (q.y - .14) / .144)); return step(.46, hash(c + id * 7.3)) * smoothstep(.0, .06, .5 - abs(fract((q.y - .14) / .144) - .5)) ;
      }
      void main() {
        float d = length(vAt), a = atan(vAt.y, vAt.x) + 3.14159; if (d > 1.) discard;
        float v = 0.;
        v += line(d, a, .955, .007, 0., time * .01) + .8 * line(d, a, .925, .0028, .05, -time * .01);
        v += line(d, a, .775, .005, .12, .3 - time * .014) + .9 * line(d, a, .545, .004, .30, .6 + time * .02) + line(d, a, .205, .006, .5, .1);
        // 外圈的字，一個一個亮起來
        float turn = a + time * .07, n = 36., cell = floor(turn / TAU * n), wrap = mod(cell, n);
        float shown = smoothstep(.0, .06, drawn - .18 - .62 * fract((wrap + .5) / n));
        v += shown * rune(vec2(fract(turn / TAU * n), (d - .795) / .11), wrap) * .85;
        // 中間的星形
        float star = 9., spin = -time * .10;
        for (int i = 0; i < 8; i++) {
          if (float(i) >= points) break;
          float s = float(i) / points * TAU + spin, e = s + TAU * floor(points * .5 - .01) / points;
          if (points == 6.) e = s + TAU / 3.;
          if (points == 8.) e = s + TAU * 3. / 8.;
          star = min(star, part(vAt, vec2(cos(s), sin(s)) * .765, vec2(cos(s), sin(s)) * .765 + (vec2(cos(e), sin(e)) - vec2(cos(s), sin(s))) * .765 * smoothstep(.25, .85, drawn)));
          float node = length(vAt - vec2(cos(s), sin(s)) * .655); v += smoothstep(.0, .3, drawn - .45) * (smoothstep(.052, .046, node) - smoothstep(.040, .034, node) + .5 * exp(-node * 34.));
        }
        float px = fwidth(d); v += step(.25, drawn) * (smoothstep(.0045 + px, .0045 - px, star) + .28 * exp(-star * 46.));
        // 內圈的刻度
        float tick = abs(fract((a - time * .12) / TAU * 48.) - .5); v += smoothstep(.12, .06, tick) * smoothstep(.02, .015, abs(d - .505)) * smoothstep(.4, .7, drawn) * .8;
        float haze = (.16 + .10 * fbm(vAt * 5. + time * .3)) * smoothstep(1., .1, d) * drawn, heart = exp(-d * 5.) * .8 * drawn;
        vec3 c = mix(deep, color, clamp(v, 0., 1.)) + vec3(1.) * smoothstep(.75, 1.7, v) * .75;
        float k = v * (.75 + glow) + (haze + heart) * glow;
        gl_FragColor = vec4(c, clamp(k, 0., 1.) * smoothstep(1., .97, d));
        ${out}
      }`, 0, frame => frame.drawn > 0);
  }

  /** 爆發時貼著海面衝出去的光圈。 */
  private shock() {
    this.add(new PlaneGeometry(44, 44).rotateX(-Math.PI / 2).translate(0, .03, 0), flat, `uniform float since; uniform vec3 color; varying vec2 vAt; ${noise}
      float band(float d, float r, float w) { return smoothstep(w, 0., abs(d - r)) * (.6 + .4 * smoothstep(r - w, r, d)); }
      void main() {
        float d = length(vAt) * 22., a = atan(vAt.y, vAt.x), s = max(0., since), v = 0.;
        v += band(d, 1. + 20. * (1. - exp(-s * 1.9)), .35 + s * 2.4) * exp(-s * 2.1) * 1.3;
        v += band(d, 1. + 13. * (1. - exp(-(s - .1) * 1.8)), .25 + s * 1.4) * exp(-s * 1.9) * step(.1, s);
        v *= .7 + .3 * noise(vec2(a * 14., 1.));
        gl_FragColor = vec4(mix(color, vec3(1.), v * .5), clamp(v, 0., 1.));
        ${out}
      }`, 1, ({ since }) => since >= 0 && since < 2.4);
  }

  /** 角色身後放射的光。 */
  private rays() {
    this.add(new PlaneGeometry(34, 22).translate(0, 2.3, -3), flat, `uniform float time, rays, since; uniform vec3 color, deep; varying vec2 vAt; ${noise}
      void main() {
        vec2 p = vAt * vec2(17., 11.); float d = length(p), a = atan(p.y, p.x);
        float beams = smoothstep(.42, .80, .62 * noise(vec2(a * 5.5 + time * .10, 3.)) + .52 * noise(vec2(a * 13. - time * .16, 8.)));
        // 兩側的角度接不起來的那一條藏在正左方，讓它淡掉
        beams *= smoothstep(0., .25, 3.14159 - abs(a));
        float reach = 1. - exp(-max(0., since) * 5.), v = beams * smoothstep(13. * reach + .1, 1., d) * .8 + .85 * exp(-d * .55) + .25 * smoothstep(9., 0., d);
        gl_FragColor = vec4(mix(deep, color, clamp(.35 + v, 0., 1.)) + vec3(.55) * exp(-d * .9), clamp(v * rays, 0., 1.));
        ${out}
      }`, -2, ({ rays }) => rays > 0);
  }

  private pillar() {
    this.add(new PlaneGeometry(8, 17).translate(0, 8.35, -.2), flat, `uniform float time, wide, beam; uniform vec3 color; varying vec2 vAt; ${noise}
      void main() {
        float x = vAt.x * 4., y = (vAt.y * .5 + .5) * 17., flare = wide * (1. + .5 * exp(-y * 1.4));
        float core = exp(-pow(x / (flare * .55), 2.)), body = exp(-pow(x / (flare * 1.5), 2.));
        float streak = .55 + .75 * smoothstep(.35, .8, noise(vec2(x / max(.12, wide) * 3.2 + 10., y * .35 - time * 5.)));
        float v = (core * 1.15 + body * .55 * streak) * smoothstep(17., 6., y) * smoothstep(-.05, .12, y) * smoothstep(1., .7, abs(vAt.x));
        gl_FragColor = vec4(mix(color, vec3(1.), clamp(core * 1.1, 0., 1.)), clamp(v * beam, 0., 1.));
        ${out}
      }`, 3, ({ beam }) => beam > 0);
  }

  private crystals() {
    const vertex = `attribute vec4 place; attribute vec3 lean, edge; uniform float grow, crown, since, time; varying vec3 vN, vV, vE; varying float vY, vA, vSeed;
      mat3 turn(vec3 k, float a) { float c = cos(a), s = sin(a), t = 1. - c; return mat3(t*k.x*k.x+c, t*k.x*k.y+s*k.z, t*k.x*k.z-s*k.y, t*k.x*k.y-s*k.z, t*k.y*k.y+c, t*k.y*k.z+s*k.x, t*k.x*k.z+s*k.y, t*k.y*k.z-s*k.x, t*k.z*k.z+c); }
      void main() {
        float seed = lean.z, big = BIG, up = clamp((big > .5 ? crown : grow) * 1.6 - seed * .6, 0., 1.); up = 1. - pow(1. - up, 3.) * (1. - .0 * seed); up *= 1. + .12 * sin(up * 3.1416);
        vec3 p = position * vec3(place.z, place.w, place.z) * vec3(min(1., up * 1.3), up, min(1., up * 1.3)), axis = normalize(vec3(cos(lean.x + 1.5708), 0., sin(lean.x + 1.5708)));
        mat3 m = turn(axis, -lean.y); vec3 n = m * normal; p = m * p; vA = 1.;
        vec3 at = vec3(place.x, 0., place.y);
        if (big < .5 && since >= 0.) {
          // 爆發時整根飛出去，邊轉邊縮小
          float s = min(since, .8), gone = clamp(s / (.45 + .3 * seed), 0., 1.); mat3 w = turn(normalize(vec3(seed - .5, .4, seed * 3. - 1.4)), s * (7. + 6. * seed));
          p = w * ((p - vec3(0., place.w * .5, 0.)) * (1. - gone)); n = w * n; vec3 away = normalize(vec3(place.x, .9 + seed * 1.6, place.y)); at += away * (1. - exp(-s * 4.)) * (3.4 + 3. * seed) + vec3(0., place.w * .5, 0.); vA = 1. - gone * gone;
        }
        vY = position.y; vE = edge; vSeed = seed; vec4 world = modelMatrix * vec4(at + p, 1.); vN = n; vV = normalize(cameraPosition - world.xyz); vA *= step(.001, up); gl_Position = projectionMatrix * viewMatrix * world;
      }`;
    const fragment = `uniform vec3 color, deep; uniform float glow, time; varying vec3 vN, vV, vE; varying float vY, vA, vSeed; ${crystalLight}
      void main() {
        float face; vec3 c = crystal(color, deep, vN, vV, vY, vE, fract(time * .22 + vSeed) * 2.2 - .3, .5 + .5 * glow, face);
        gl_FragColor = vec4(c, vA * (.84 + .16 * face));
        ${out}
      }`;
    const plant = (big: boolean, count: number, spot: (i: number) => readonly [x: number, z: number, thick: number, tall: number, angle: number, tilt: number]) => {
      const geometry = crystalShape(), place: number[] = [], lean: number[] = [];
      // 由後往前畫，近的蓋住遠的。
      const all = Array.from({ length: count }, (_, i) => [...spot(i), pseudo(i, 9)] as const).sort((a, b) => a[1] - b[1]);
      for (const [x, z, thick, tall, angle, tilt, seed] of all) { place.push(x, z, thick, tall); lean.push(angle, tilt, seed); }
      geometry.setAttribute('place', new InstancedBufferAttribute(new Float32Array(place), 4)).setAttribute('lean', new InstancedBufferAttribute(new Float32Array(lean), 3));
      geometry.instanceCount = count;
      this.add(geometry, vertex.replace('BIG', big ? '1.' : '0.'), fragment, big ? -1 : 2, ({ buds, crown, since }) => big ? crown > 0 : buds > 0 && since < .8 || since >= 0 && since < .8, { solid: true });
    };
    plant(false, 22, i => { const a = i / 22 * Math.PI * 2 + pseudo(i, 1) * .2, r = 4.75 + pseudo(i, 2) * .7; return [Math.cos(a) * r, Math.sin(a) * r * .9, .10 + pseudo(i, 3) * .12, .45 + pseudo(i, 4) * 1.15, a, .18 + pseudo(i, 5) * .35]; });
    // 身後的扇形：中間高、兩邊低，往外倒。
    plant(true, 26, i => { const k = i / 25 * 2 - 1, near = i % 2, a = k > 0 ? 0 : Math.PI; return [k * (4.3 + near * .5), -1.9 + near * .7 + pseudo(i, 2) * .3, .20 + pseudo(i, 3) * .20, (near ? 1.5 : 3.5) * (1 - .52 * Math.abs(k)) * (.75 + pseudo(i, 4) * .5), a, Math.abs(k) * .55 + pseudo(i, 5) * .08]; });
  }

  /** 飛散的光點：先往中心收，爆發後往外炸開，再慢慢飄下來。 */
  private sparks() {
    const count = 230, corner: number[] = [], seed: number[] = [], index: number[] = [];
    for (let i = 0; i < count; i++) {
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x!, y!, i / count); seed.push(pseudo(i, 1), pseudo(i, 2), pseudo(i, 3)); }
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    this.add(quads(corner, seed, index), `attribute vec3 seed; uniform float gather, since, time; varying vec2 vAt; varying float vA, vHot;
      void main() {
        float id = position.z, a = seed.x * 6.28318, size; vec3 p; vHot = 0.;
        if (since < 0.) {
          float k = clamp(gather * 1.9 - id * .9, 0., 1.), e = k * k, r = mix(3.2 + 4.2 * seed.y, .12, e), swirl = a + e * 4.4 + time * .25;
          p = vec3(cos(swirl) * r, mix(.15 + 3.6 * seed.z * seed.z, 1.3 + seed.z, e), sin(swirl) * r * .8); vA = smoothstep(0., .18, k) * smoothstep(1., .90, k); size = mix(.055, .10, k) * (.6 + seed.y); vHot = e;
        } else {
          float life = 3.2 + 5. * seed.y, s = since, loop = fract((s - .0) / life), first = step(s, life), t = first > .5 ? s : loop * life;
          vec3 dir = normalize(vec3(cos(a), .1 + 1.1 * seed.z, sin(a) * .8)); float reach = (2.2 + 7.5 * seed.y * seed.y) * (1. - exp(-t * 2.6));
          // 炸開的那一次從中心出發，之後從天上慢慢落。
          p = first > .5 ? vec3(0., 1.4, 0.) + dir * reach - vec3(0., .22 * t * t * .35, 0.) : vec3(cos(a) * (1. + 7.5 * seed.y), 6.2 - t * (.5 + .5 * seed.z), -2.5 + 5. * seed.z);
          p.x += .22 * sin(time * .9 + seed.x * 30.); float age = t / life; vA = smoothstep(0., .02 + .1 * (1. - first), age) * smoothstep(1., .6, age); size = (.05 + .10 * seed.z) * (1. + 1.1 * exp(-t * 3.)); vHot = exp(-t * 2.);
        }
        float w = time * (.3 + seed.y) + a; vAt = mat2(cos(w), -sin(w), sin(w), cos(w)) * position.xy;
        vec4 view = viewMatrix * modelMatrix * vec4(p, 1.); view.xy += position.xy * size * 1.5; gl_Position = projectionMatrix * view;
      }`, `uniform vec3 color; uniform float kind; varying vec2 vAt; varying float vA, vHot;
      void main() {
        float d = length(vAt), v = .7 * exp(-d * 5.);
        if (kind == 1.) { float a = mod(atan(vAt.y, vAt.x), 1.0472) - .5236; vec2 q = vec2(cos(a), sin(a)) * d; v += smoothstep(.07, .02, abs(q.y)) * smoothstep(.78, .72, q.x); vec2 b = q - vec2(.46, 0.); v += smoothstep(.06, .02, abs(abs(b.y) - b.x * 1.1)) * step(0., b.x) * step(b.x, .22); }
        else if (kind == 3.) v += smoothstep(.5, .45, d) * smoothstep(.40, .46, length(vAt - vec2(.2, .1)));
        else if (kind == 2.) v += smoothstep(.45, .1, abs(vAt.x) + abs(vAt.y) * .6);
        else { vec2 q = abs(vAt); v += smoothstep(.10, 0., q.x * q.y * 9.) * smoothstep(.95, .1, d); }
        gl_FragColor = vec4(mix(color, vec3(1.), .35 + .5 * vHot), clamp(v * vA, 0., 1.) * smoothstep(1., .85, d));
        ${out}
      }`, 4, ({ gather, since }) => gather > 0 || since >= 0 && since < 59);
  }

  /** 開頭落進海裡的流星。 */
  private meteor() {
    this.add(quads([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], Array(12).fill(0), [0, 1, 2, 0, 2, 3]), `uniform float star; varying vec2 vAt; varying float vLong;
      void main() {
        float k = star * star; vec3 from = vec3(5.2, 7.4, -5.), to = vec3(0., .05, 0.), head = mix(from, to, k), tail = mix(from, to, max(0., k - .34 * smoothstep(0., .5, star)));
        vec4 a = projectionMatrix * modelViewMatrix * vec4(head, 1.), b = projectionMatrix * modelViewMatrix * vec4(tail, 1.); vec2 along = normalize((a.xy / a.w - b.xy / b.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.) + 1e-5), side = vec2(-along.y, along.x);
        vLong = length((a.xy / a.w - b.xy / b.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.)) / .085 + 1.; vec4 at = mix(b, a, position.x); vec2 push = side * position.y * .085 + along * (position.x > .5 ? .085 : 0.); at.xy += push * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.) * at.w; vAt = position.xy; gl_Position = at;
      }`, `uniform vec3 color; uniform float star; varying vec2 vAt; varying float vLong;
      void main() {
        float x = vAt.x, w = mix(.03, .26, x), v = exp(-pow(vAt.y / w, 2.)) * x * x * smoothstep(1., .9, x);
        vec2 q = vec2((x - 1.) * vLong + 1., vAt.y); float d = length(q), ball = exp(-d * d * 14.) * 1.4 + .5 * exp(-d * 4.) + .9 * exp(-abs(q.x) * 16.) * smoothstep(1., 0., abs(q.y));
        gl_FragColor = vec4(mix(color, vec3(1.), clamp(v * .7 + ball, 0., 1.)), clamp(v + ball, 0., 1.) * smoothstep(0., .1, star) * smoothstep(1., .8, abs(q.y)) * smoothstep(1., .8, q.x));
        ${out}
      }`, 5, ({ star }) => star > 0 && star < 1);
  }

  private veil() {
    this.add(new PlaneGeometry(2, 2), 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', 'uniform vec3 color; uniform float white; void main() { gl_FragColor = vec4(mix(color, vec3(1.), .4 + .6 * white), white); }', 90, ({ white }) => white > .004, { solid: true, loose: true });
  }

  /** 擺成第 t 秒的樣子。time 是一直往前走的秒數，x 是角色站的位置，爆發的白光裡移過去。 */
  pose(t: number, frame: Frame, time: number, x: number) {
    const { own } = this, burst = frame.since >= 0;
    own.time.value = time; own.drawn.value = frame.drawn; own.glow.value = frame.glow; own.star.value = frame.star; own.gather.value = frame.gather; own.wide.value = frame.wide; own.beam.value = frame.beam;
    own.grow.value = burst ? 1 : frame.buds; own.crown.value = frame.crown; own.since.value = frame.since; own.rays.value = frame.rays; own.white.value = frame.white;
    own.color.value.copy(burst ? this.main : this.omen);
    this.core.position.x = burst ? x : 0;
    for (const { mesh, on } of this.made) mesh.visible = on(frame);
    light.color.value.copy(own.color.value); light.at.value.set(this.core.position.x, 0, 0);
    light.power.value = Math.min(1.5, frame.glow * .8 + frame.beam * .5); light.dim.value = frame.dim;
    const ring = (since: number) => since > 0 && since < 3.5 ? since * 4.2 : 0;
    if (burst) light.waves.value.set(ring(frame.since), ring(frame.since - .25), ring(frame.since - .5)); else light.waves.value.set(ring(t - beats.drop), ring(t - beats.drop - .4), ring(t - beats.drop - .9));
  }
}
