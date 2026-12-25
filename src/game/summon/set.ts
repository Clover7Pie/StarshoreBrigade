import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { Level } from '../stage/quality';
import type { StageSetDef } from '../stage/types';

// 召喚的地方：夜裡的海面，滿天星星。全部由程式畫，沒有圖。
// 光從哪裡來、什麼顏色、多亮，由演出（rite.ts）寫進 light。

export const eye = [0, 1.75, 9] as const, aimed = [0, 2.05, 0] as const, lens = 36;
export const light = {
  color: { value: new Color('#8fd8ff') }, power: { value: 0 }, at: { value: new Vector3() },
  /** 水面上的漣漪：各自擴散到幾公尺，0 是沒有。 */
  waves: { value: new Vector3() }, dim: { value: 0 },
};
const look = { time: { value: 0 }, fine: { value: 1 }, ...light };

export const noise = `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return v; }`;
/** 天空往這個方向看是什麼顏色。海面的倒影用同一份。 */
const sky = `
  vec3 heaven(vec3 d) {
    float up = clamp(d.y, 0., 1.), side = d.x / max(.2, -d.z);
    vec3 c = mix(vec3(.62, .70, 1.), vec3(.31, .33, .80), smoothstep(0., .10, up));
    c = mix(c, vec3(.13, .13, .46), smoothstep(.06, .30, up));
    c = mix(c, vec3(.055, .05, .24), smoothstep(.25, .62, up));
    c += vec3(.42, .16, .30) * exp(-up * 16.) * (.6 + .4 * sin(side * 2.2 + 1.));
    return c;
  }`;

function dome() {
  const mesh = new Mesh(new SphereGeometry(400, 32, 16), new ShaderMaterial({
    uniforms: look, side: 2, depthWrite: false,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float time, fine, power, dim; uniform vec3 color; varying vec3 vAt; ${noise}${sky}
      /** 一層星星：每格最多一顆，自己一明一暗。 */
      float stars(vec2 p, float rate, float size) {
        vec2 cell = floor(p), f = fract(p) - .5; float h = hash(cell);
        if (h > rate) return 0.;
        vec2 off = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - .5) * .6, q = f - off;
        float d = length(q), beat = .65 + .35 * sin(time * (1. + 3. * hash(cell + 1.3)) + h * 90.);
        float cross_ = max(0., 1. - abs(q.x) / (size * 4.)) * smoothstep(size * .5, 0., abs(q.y)) + max(0., 1. - abs(q.y) / (size * 4.)) * smoothstep(size * .5, 0., abs(q.x));
        return beat * (smoothstep(size, size * .2, d) + .55 * cross_);
      }
      void main() {
        vec3 d = normalize(vAt - vec3(0., 1.75, 9.)), c = heaven(d);
        vec2 p = vec2(atan(d.x, -d.z), d.y);
        // 斜斜的一條銀河
        float band = p.y * .92 - p.x * .38 - .30, cloud = fbm(p * vec2(5., 9.) + 3.), milky = exp(-band * band * 38.) * smoothstep(.2, .8, cloud);
        c += milky * vec3(.42, .40, .85);
        c += milky * smoothstep(.5, .85, fbm(p * 16.)) * vec3(.5, .35, .55);
        // 極光似的光帶，召喚時跟著亮起來
        float wave = p.y - .20 - .05 * sin(p.x * 3.1 + time * .11) - .025 * sin(p.x * 7.3 - time * .17), veil = smoothstep(0., .02, wave) * exp(-max(0., wave) * 9.) * (.55 + .45 * noise(vec2(p.x * 22. + time * .15, 1.)));
        c += veil * mix(vec3(.18, .42, .62), color, .6) * (.42 + .5 * power);
        float high = smoothstep(.03, .22, d.y);
        c += high * stars(p * 34., .20, .10) * vec3(1., .96, .88);
        if (fine > .5) c += high * (stars(p * 72. + 9., .22, .13) * .6 + milky * stars(p * 120., .4, .16) * .7) * vec3(.82, .88, 1.);
        // 地平線上的雲，底下被海面映亮
        float puff = fbm(vec2(p.x * 5. + time * .004, 2.)) * .13 + .035 * noise(vec2(p.x * 26., 4.)), edge = smoothstep(.006, -.006, p.y - puff + .008);
        vec3 fluffy = mix(vec3(.86, .82, 1.), vec3(.40, .42, .88), smoothstep(0., .10, p.y));
        c = mix(c, fluffy + color * power * .16 * exp(-abs(p.x) * 2.5), edge * smoothstep(-.01, .03, p.y) * .82);
        c += color * power * .20 * exp(-length(p * vec2(1., 1.6)) * 3.2);
        gl_FragColor = vec4(pow(max(c, 0.), vec3(1.7)) * (1. - .7 * dim), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -30;
  return mesh;
}

function sea() {
  const mesh = new Mesh(new PlaneGeometry(500, 400, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -190), new ShaderMaterial({
    uniforms: look, depthWrite: false,
    vertexShader: 'varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }',
    fragmentShader: `uniform float time, fine, power, dim; uniform vec3 color, at, waves; varying vec3 vAt; ${noise}${sky}
      /** 擴散到 r 的一圈漣漪。 */
      float ring(float d, float r) { return r <= 0. ? 0. : smoothstep(.55, 0., abs(d - r)) * smoothstep(16., 2., r) * sin((d - r) * 9.); }
      void main() {
        vec3 to = vAt - cameraPosition; float far = length(to); vec3 d = to / far;
        vec2 p = vAt.xz; float calm = smoothstep(70., 6., far);
        float n = noise(p * vec2(.55, 1.7) + vec2(time * .22, time * .5)) + (fine > .5 ? .5 * noise(p * vec2(1.6, 4.6) - vec2(time * .3, time * .4)) : .25) - .75;
        float away = length((p - at.xz) * vec2(1., 1.)), rings = ring(away, waves.x) + ring(away, waves.y) + ring(away, waves.z); rings = max(rings, -.25);
        float tilt = (n * .20 + rings * .16) * calm + n * .05;
        vec3 up = normalize(vec3(d.x + tilt * .5, max(.015, -d.y + tilt * .55), d.z));
        vec3 c = heaven(up) * vec3(.62, .72, .94);
        c = mix(c, vec3(.075, .10, .36), .55 * smoothstep(.02, .30, -d.y));
        // 浪尖的亮線和碎光
        c += smoothstep(.40, .62, n + rings * .5) * vec3(.42, .55, .95) * (.25 + .55 * calm);
        c += rings * calm * mix(vec3(.5, .7, 1.), color, .5) * .7;
        // 魔法陣和光柱照在水上：一圈暈開，加一道往鏡頭拉長的倒影
        float glow = exp(-away * .42), wide = 1.1 + .05 * far, streak = exp(-pow((p.x - at.x) / wide, 2.)) * smoothstep(-2., 3., p.y - at.z) * (.45 + .75 * smoothstep(-.1, .45, n));
        c += color * power * (glow * (.55 + .5 * n) + .55 * streak);
        c = mix(c, vec3(.60, .66, 1.), smoothstep(40., 260., far) * .75);
        gl_FragColor = vec4(pow(max(c, 0.), vec3(1.7)) * (1. - .7 * dim), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -28;
  return mesh;
}

/** 從海面往上飄的小光點，沒在演出時也有。 */
function motes() {
  const count = 34, seed: number[] = [], corner: number[] = [], index: number[] = [];
  for (let i = 0; i < count; i++) {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { seed.push(i * .6180339 % 1, i * .7548776 % 1, i * .5698402 % 1); corner.push(x!, y!, 0); }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const mesh = new Mesh(quads(corner, seed, index), new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    vertexShader: `attribute vec3 seed; uniform float time; varying vec2 vAt; varying float vA;
      void main() {
        float age = fract(time * (.05 + .05 * seed.x) + seed.y); vAt = position.xy; vA = sin(age * 3.1416) * (.5 + .5 * sin(time * 2. + seed.z * 40.));
        vec3 p = vec3((seed.z - .5) * 15. + .4 * sin(time * .5 + seed.x * 20.), age * 4.6, -5. + 9. * seed.x);
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += position.xy * (.03 + .045 * seed.y); gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform vec3 color; varying vec2 vAt; varying float vA; void main() { float d = length(vAt), a = smoothstep(1., 0., d); gl_FragColor = vec4(mix(color, vec3(1.), a * a), a * a * vA * .8);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -5;
  return mesh;
}

/** 一堆小方片：position 是角落，seed 是每片自己的亂數。 */
export function quads(corner: number[], seed: number[], index: number[]) {
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(corner), 3)).setAttribute('seed', new BufferAttribute(new Float32Array(seed), 3)).setIndex(index);
}

export default {
  assets: [],
  async load() {
    const scene = new Scene();
    scene.background = new Color('#171552');
    scene.add(dome(), sea(), motes());
    return {
      scene,
      shots: { rite: { at: eye, look: aimed, fov: lens } },
      room: { side: 1.2, up: .5, down: .4, near: 3 },
      sway: .03,
      update(time: number) { look.time.value = time; },
      tune(level: Level) { look.fine.value = level === 'low' ? 0 : 1; },
      leave() { light.power.value = 0; light.dim.value = 0; light.waves.value.set(0, 0, 0); },
    };
  },
} satisfies StageSetDef;
