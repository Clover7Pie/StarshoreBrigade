import { BufferAttribute, BufferGeometry, Mesh, type PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import type { Air } from '../../air';
import type { Point, SkyMoon } from '../../types';
import { moons } from './atlas';
import { cutout } from './cards';

// 天上唯一的月亮，自己一層：跟著階段換樣子，可以裂掉左半邊、整顆炸碎、沒破時砸到隊伍身上，也可以重新拼回來。
/** 碎塊的中心，以月亮半徑為 1。前四塊在左半邊，第一下就鬆開。和示意圖 `art-src/bosses/dragon/tools/moon.mjs` 同一套切法。 */
const cells = ([[158, .66], [205, .66], [112, .78], [250, .78], [66, .72], [18, .66], [-28, .7], [-74, .74], [0, .02]] as const).map(([a, r]) => [Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r] as const);
const loose = 4, bits = 46;
/** 月亮掛在離鏡頭多遠；砸下來落在哪裡、那時半徑幾公尺。 */
const far = 60, ground = new Vector3(-2.9, 1.05, .9), landed = 1.7;
const f = (value: number) => value.toFixed(4), box = ({ u, v, w, h }: { u: number; v: number; w: number; h: number }) => `vec4(${[u, v, w, h].map(f).join(', ')})`;

/** 月亮現在的樣子，全部 0～1。 */
export interface MoonState {
  /** 左半邊鬆開的程度。 */ crack: number;
  /** 炸開的程度：1 是碎塊散在天上，倒著走就是拼回來。 */ burst: number;
  /** 往隊伍砸下來的進度。 */ fall: number;
  /** 還看不看得見。 */ here: number;
  /** 炸開時的光：碎屑和一道一道射出去的光，很快收掉。 */ rays: number;
  /** 碎掉以後，整片天亮了多少。 */ open: number;
}
type Key = keyof MoonState;
const whole: MoonState = { crack: 0, burst: 0, fall: 0, here: 1, rays: 0, open: 0 };

/** 控制月亮的幾件事。每件都可以隨時打斷，從當下的樣子接著走。 */
export class Moon implements SkyMoon {
  rate = 1;
  /** 每格由 `place` 更新。 */
  spot: Point = [0, 0, -far]; size = 1;
  get here() { return this.now.here; }
  readonly now: MoonState = { ...whole };
  /** 從炸開算起的秒數，碎屑照它飛。 */
  since = 9;
  private tweens: { key: Key; from: number; to: number; at: number; seconds: number; ease: (t: number) => number }[] = [];
  private queue: { wait: number; run: () => void }[] = [];
  private go(key: Key, to: number, seconds: number, ease: (t: number) => number = t => 1 - (1 - t) ** 3) {
    this.tweens = this.tweens.filter(one => one.key !== key);
    if (seconds > 0) this.tweens.push({ key, from: this.now[key], to, at: 0, seconds, ease }); else this.now[key] = to;
  }
  /** 第一個人打中：左半邊鬆開。 */
  crack(seconds = .3) { this.queue = []; this.go('crack', 1, seconds, t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); }
  /** 第二個人打中：整顆炸碎，天亮起來。 */
  shatter(seconds = .8) {
    this.queue = []; this.go('burst', 1, seconds); this.go('open', 1, seconds * .3); this.burst(seconds);
  }
  /** 沒破：往隊伍砸下來，落地就碎掉。整段 `seconds` 秒，落地在 82 % 的地方。 */
  drop(seconds = .75) {
    const land = seconds * .82;
    this.queue = [{ wait: land, run: () => { this.go('burst', 1, seconds * .6); this.go('here', 0, seconds * .7, t => t ** 3); this.burst(seconds * .8); } }];
    this.go('fall', 1, land, t => t ** 2.6);
  }
  /** 馬上落地碎掉。減少動態時不砸下來，直接在天上碎。 */
  land(sky = false) {
    if (this.now.fall >= 1 && this.now.burst > 0) return;
    this.queue = []; this.tweens = this.tweens.filter(({ key }) => key !== 'fall'); if (!sky) this.now.fall = 1;
    this.go('burst', 1, .4); this.go('here', 0, .5, t => t ** 3); this.burst(.6);
  }
  /** 拼回完整的一顆：下一波、重來、換階段時用。0 秒就是立刻。 */
  mend(seconds = .7) {
    this.queue = []; this.tweens = this.tweens.filter(({ key }) => key !== 'fall');
    if (this.now.fall > 0) { this.now.fall = 0; this.now.burst = 0; this.now.crack = 0; this.now.here = 0; }
    for (const key of ['crack', 'burst', 'open', 'rays'] as const) this.go(key, 0, seconds, t => t * t * (3 - 2 * t));
    this.go('here', 1, seconds);
  }
  /** 直接擺成某個樣子：0 完整、1 裂一半、2 碎了、3 砸下來不見了。重連和重看時用。 */
  set(state: 0 | 1 | 2 | 3) { this.tweens = []; this.queue = []; this.since = 9; Object.assign(this.now, whole, { crack: state > 0 ? 1 : 0, burst: state > 1 ? 1 : 0, open: state === 2 ? 1 : 0, here: state === 3 ? 0 : 1 }); }
  step(real: number) {
    const delta = real * this.rate;
    this.since += delta;
    for (const one of [...this.queue]) if ((one.wait -= delta) <= 0) { this.queue = this.queue.filter(other => other !== one); one.run(); }
    for (const one of [...this.tweens]) { one.at = Math.min(1, one.at + delta / one.seconds); this.now[one.key] = one.from + (one.to - one.from) * one.ease(one.at); if (one.at >= 1) this.tweens = this.tweens.filter(other => other !== one); }
  }
  private burst(seconds: number) { this.since = 0; this.now.rays = 1; this.go('rays', 0, seconds, t => t); }
}

const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
/** 畫月亮的一層。平常只畫一片，裂開以後才畫碎塊和碎屑。 */
export function disc(air: Air, look: ShaderMaterial['uniforms'], moon: Moon) {
  const corner: number[] = [], cell: number[] = [], random = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const add = (kind: number, x: number, y: number) => { const r = random(); for (const [i, j] of quad) { corner.push(i, j, 0); cell.push(kind, x, y, r); } };
  // 0 是整顆（裂開時變成縫裡的光），1～9 是碎塊，-1 是碎屑
  add(0, 0, 0); cells.forEach(([x, y], i) => add(i + 1, x, y));
  for (let i = 0; i < bits; i++) { const a = random() * Math.PI * 2, r = .5 + 1.9 * random(); add(-1, Math.cos(a) * r, Math.sin(a) * r); }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  geometry.setAttribute('cell', new BufferAttribute(new Float32Array(cell), 4));
  const own = { spot: { value: new Vector3() }, radius: { value: 1 }, crack: { value: 0 }, burst: { value: 0 }, here: { value: 1 }, since: { value: 9 }, falling: { value: 0 } };
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look, ...own }, ...cutout, depthTest: false,
    vertexShader: `
      attribute vec4 cell; uniform vec3 spot; uniform float radius, crack, burst, since, time, falling; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        vAt = position.xy; vKind = cell.x; vShow = 1.; vec2 p = position.xy, off = vec2(0.); float size = 1., turn = 0.;
        if (cell.x > .5) {
          float free = max(cell.x < ${f(loose + .5)} ? crack : 0., burst), b = burst; vec2 away = length(cell.yz) > .1 ? cell.yz : vec2(.1, -.9);
          size = mix(1., .42 + .20 * cell.w, b);
          // 鬆開的先往外推一點；炸開後散在月亮四周，慢慢浮著
          off = away * (free * .26 * (1. - b) + b * (1.45 + .75 * cell.w)) + vec2(0., b * .10 * sin(time * .8 + cell.x * 2.));
          turn = free * (cell.w - .5) * .7 + b * ((cell.w - .5) * 5. + .15 * sin(time * .5 + cell.x));
          p = (p - cell.yz) * size + cell.yz * (1. - b);
        } else if (cell.x < -.5) {
          // 碎屑：往外噴，再往下掉
          float t = since / (.55 + .75 * cell.w), go = 1. - pow(1. - min(t, 1.), 3.);
          vShow = step(t, 1.) * (1. - t * t); size = (.035 + .075 * fract(cell.w * 7.)) * (1. - .5 * t); turn = cell.w * 6. + t * (4. + 6. * cell.w); off = cell.yz * (.35 + 1.5 * go) - vec2(0., 1.1 * t * t); p *= size;
        }
        vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p + off;
        gl_Position = projectionMatrix * viewMatrix * vec4(spot + vec3(q * radius, 0.), 1.);
      }`,
    fragmentShader: `
      uniform sampler2D moons; uniform vec3 halo; uniform float full, frost, dark, crescent, crack, burst, here, flash, falling; varying vec2 vAt; varying float vKind, vShow;
      vec4 face(vec4 box, vec2 p) { return texture2D(moons, box.xy + clamp(p * .5 + .5, 0., 1.) * box.zw); }
      float jag(float t) { return abs(fract(t * 5.3) - .5) * .09; }
      const vec2 cells[9] = vec2[9](${cells.map(([x, y]) => `vec2(${f(x)}, ${f(y)})`).join(', ')});
      void main() {
        if (vKind < -.5) {
          float a = smoothstep(1., .8, abs(vAt.x) * .8 + abs(vAt.y)) * vShow; if (a < .01) discard;
          gl_FragColor = vec4(mix(halo, vec3(1.), .55 + .3 * vAt.y), 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a; return;
        }
        // 三種樣子照份量混在一起，換階段時慢慢過去
        vec4 a = face(${box(moons.moonFull)}, vAt), b = face(${box(moons.moonFrost)}, vAt), d = face(${box(moons.moonDark)}, vAt);
        vec3 s = full * (1. - pow(1. - sqrt(a.rgb), vec3(1.7))) + frost * (1. - pow(1. - sqrt(b.rgb), vec3(1.9))) + dark * min(sqrt(d.rgb) * 1.12, 1.);
        float r = length(vAt), show = full * a.a + frost * b.a + dark * d.a;
        // 弦月：右上那一塊沒照到光，只留一點點看得出是圓的
        float hidden = 1. - smoothstep(.985, 1.02, length(vAt - vec2(.41, .27)) / .93); s = mix(s, vec3(1., .985, .90), crescent * .75); show *= 1. - crescent * max(hidden * .90, smoothstep(.95, .975, r) * .9); s = mix(s, vec3(.42, .52, .82), crescent * hidden);
        if (crack > .001 || burst > .001) {
          vec2 q = vec2(vAt.x + jag(vAt.y), vAt.y + jag(vAt.x + .3)); float one = 9., two = 9.; int id = 0;
          for (int i = 0; i < 9; i++) { float far = distance(q, cells[i]); if (far < one) { two = one; one = far; id = i; } else if (far < two) two = far; }
          float gap = two - one, hot = id < ${loose} ? .05 : .035, on = id < ${loose} ? crack : max(burst, crack * .8);
          if (vKind < .5) {
            // 縫裡的光：炸開時跟著亮一下再消失
            float lum = smoothstep(1., .2, length(vAt + vec2(.3, 0.))); s = mix(vec3(1., .80, .38), vec3(1., .97, .82), lum); show *= (id < ${loose} ? 1. : smoothstep(.12, .06, gap)) * on * smoothstep(.45, .0, burst);
          } else {
            if (id != int(vKind - .5)) discard;
            vec3 edge = mix(vec3(.17, .08, .18), vec3(1., .75, .51), dark); float line = smoothstep(hot * 2.6, hot * 1.4, gap);
            s = mix(s, id < ${loose} ? mix(s * .3, vec3(.17, .08, .18), .7) : edge, line * max(id < ${loose} ? crack : crack * .7, burst) * .9);
            show *= mix(1., smoothstep(hot * .55, hot, gap), on);
            // 炸開後的碎塊亮一點，像還帶著月光
            s = mix(s, sqrt(halo), .22 * burst * (1. - line));
          }
        } else if (vKind > .5) discard;
        s = mix(s, vec3(1.), flash * .3 + falling * .12); show *= here; if (show < .004) discard;
        gl_FragColor = vec4(s * s, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * show;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -4;
  const sky = new Vector3();
  /** 每格照鏡頭擺好。`at` 是 `hang` 算出來的位置。 */
  const place = (camera: PerspectiveCamera, at: { x: number; y: number; size: number }) => {
    const { crack, burst, fall, here } = moon.now, u = own;
    sky.set(camera.position.x + at.x * far, camera.position.y + at.y * far, camera.position.z - far);
    u.spot.value.lerpVectors(sky, ground, fall); u.radius.value = at.size * far + (landed - at.size * far) * fall;
    u.crack.value = crack; u.burst.value = burst; u.here.value = here; u.since.value = moon.since; u.falling.value = fall;
    moon.spot = u.spot.value.toArray(); moon.size = u.radius.value;
    // 掛在天上時在所有東西後面，砸下來時在角色前面
    mesh.renderOrder = fall > .3 ? 3.5 : -4;
    geometry.setDrawRange(0, crack > .001 || burst > .001 || moon.since < 1.4 ? Infinity : 6);
  };
  return { mesh, place };
}
