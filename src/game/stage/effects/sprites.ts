// 火花、碎片、衝擊波、撞擊的星芒、煙塵：全部放在同一個網格一次畫完。
// 每一片只在出生時寫一次資料，之後怎麼飛、怎麼變形都由顯示卡依時間算，所以同一刻永遠長得一樣，也不會每格配置東西。
import { AddEquation, Color, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from 'three';

/** 形狀。數字和著色器裡的順序相同。 */
export const shapes = { spark: 0, star: 1, ring: 2, cut: 3, shard: 4, puff: 5, rays: 6, wedge: 7 } as const;
export type Shape = keyof typeof shapes;

export interface Sprite {
  readonly shape: Shape;
  /** 出生的位置，公尺。 */
  readonly at: readonly [x: number, y: number, z: number];
  /** 活多久、晚多久才出現，毫秒。 */
  readonly life: number; readonly wait?: number;
  /** 大小（公尺）和長寬比（長是寬的幾倍）。 */
  readonly size: number; readonly long?: number;
  /** 每秒往哪飛幾公尺、往下的加速度、多快慢下來。 */
  readonly fly?: readonly [x: number, y: number]; readonly fall?: number; readonly drag?: number;
  /** 角度與每秒轉多少，弧度。spark 不寫就順著飛的方向。 */
  readonly angle?: number; readonly spin?: number;
  /** 壓扁幾倍，1 是不壓。平躺在地上的圈用。 */
  readonly flat?: number;
  /** 核心和外圍的顏色。 */
  readonly core: string; readonly tint: string;
  readonly alpha?: number;
}

const names = ['origin', 'motion', 'body', 'kind', 'core', 'tint'] as const;
const c = new Color();

export class Sprites {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly slots: Record<typeof names[number], InstancedBufferAttribute>;
  private next = 0;
  private seed = 1;
  /** 最晚的一片什麼時候消失。之後整個網格不畫。 */
  private until = 0;

  constructor(private readonly most: number, order: number) {
    const flat = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry();
    geometry.index = flat.index;
    geometry.setAttribute('position', flat.attributes.position!);
    this.slots = Object.fromEntries(names.map(name => { const slot = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); geometry.setAttribute(name, slot); return [name, slot]; })) as typeof this.slots;
    for (let i = 0; i < most; i++) this.slots.origin.setW(i, -1e9);
    geometry.instanceCount = most;
    this.mesh = new Mesh(geometry, new ShaderMaterial({ uniforms: { now: { value: 0 } }, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }

  add(now: number, { shape, at, life, wait = 0, size, long = 1, fly = [0, 0], fall = 0, drag = 0, angle, spin = 0, flat = 1, core, tint, alpha = 1 }: Sprite) {
    const i = this.next, { slots } = this;
    this.next = (i + 1) % this.most;
    slots.origin.setXYZW(i, at[0], at[1], at[2], now + wait);
    slots.motion.setXYZW(i, fly[0], fly[1], fall, drag);
    slots.body.setXYZW(i, size, long, angle ?? Math.atan2(fly[1], fly[0]), spin);
    slots.kind.setXYZW(i, shapes[shape], this.seed = (this.seed * 1.618034) % 1, life, flat);
    c.set(core); slots.core.setXYZW(i, c.r, c.g, c.b, angle === undefined ? 1 : 0);
    c.set(tint); slots.tint.setXYZW(i, c.r, c.g, c.b, alpha);
    this.until = Math.max(this.until, now + wait + life);
    for (const slot of Object.values(slots)) { slot.addUpdateRange(i * 4, 4); slot.needsUpdate = true; }
  }

  /** 畫面走到第幾毫秒。 */
  at(now: number) { this.mesh.material.uniforms.now!.value = now; this.mesh.visible = now <= this.until || !this.mesh.userData.warm; }
  /** 全部收掉。 */
  clear() { this.until = 0; for (let i = 0; i < this.most; i++) this.slots.origin.setW(i, -1e9); this.slots.origin.clearUpdateRanges(); this.slots.origin.needsUpdate = true; }
}

const vertexShader = `
  attribute vec4 origin, motion, body, kind, core, tint; uniform float now;
  varying vec2 vAt; varying vec4 vCore, vTint; varying vec3 vKind; varying float vAge;
  void main() {
    float t = now - origin.w, age = t / kind.z;
    if (age < 0. || age >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float s = t / 1000., k = motion.w, run = k > 0. ? (1. - exp(-k * s)) / k : s, shape = kind.x;
    vec2 move = motion.xy * run - vec2(0., .5 * motion.z * s * s), speed = motion.xy * (k > 0. ? exp(-k * s) : 1.) - vec2(0., motion.z * s);
    // 每一種形狀怎麼長大、怎麼消失
    float pop = 1. - pow(1. - min(1., t / 45.), 3.), size = body.x, wide = 1., tall = 1.;
    if (shape < .5) { float left = 1. - age; wide = mix(.35, 1., left); tall = left * left; }
    else if (shape < 1.5) { size *= pop * (1. - .75 * smoothstep(.45, 1., age)); }
    else if (shape < 2.5) { size *= 1. - pow(1. - age, 3.2); }
    else if (shape < 3.5) { wide = mix(.25, 1.06, 1. - pow(1. - min(1., age * 3.), 3.)); tall = (1. - smoothstep(.3, 1., age)) * pop; }
    else if (shape < 4.5) { size *= 1. - smoothstep(.72, 1., age); }
    else if (shape < 5.5) { size *= mix(.45, 1., 1. - pow(1. - age, 2.5)); }
    else if (shape < 6.5) { size *= mix(.7, 1.12, 1. - pow(1. - age, 3.)); }
    else { wide = pop; tall = 1. - smoothstep(.35, 1., age); }
    float angle = core.w > .5 ? atan(speed.y, speed.x) : body.z + body.w * s, c = cos(angle), n = sin(angle);
    vec2 p = position.xy * vec2(size * body.y * wide, size * tall);
    p = vec2(p.x * c - p.y * n, p.x * n + p.y * c); p.y *= kind.w;
    vAt = position.xy; vCore = core; vTint = tint; vKind = vec3(kind.xy, body.x); vAge = age;
    gl_Position = projectionMatrix * viewMatrix * vec4(origin.xyz + vec3(move + p, 0.), 1.);
  }`;
// 都是硬邊的色塊，像手繪動畫的特效層；邊緣只用一兩個像素過渡，不做暈開的光團。
const fragmentShader = `
  uniform float now; varying vec2 vAt; varying vec4 vCore, vTint; varying vec3 vKind; varying float vAge;
  float rnd(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float edge(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
  void main() {
    float shape = vKind.x, seed = vKind.y, r = length(vAt), a = atan(vAt.y, vAt.x), on = 0., hot = 0., rim = 0.;
    if (shape < .5) { float w = 1. - abs(vAt.x); w = vAt.x > 0. ? w * 1.6 : w; on = edge(abs(vAt.y) - clamp(w, 0., 1.)); hot = edge(abs(vAt.y) - clamp(w, 0., 1.) * .5); }
    else if (shape < 1.5) {
      float n = 8., k = abs(fract(a / 6.28318 * n + seed) - .5) * 2., tip = mod(floor(a / 6.28318 * n + seed + .5), 2.) < .5 ? 1. : .56, d = r - mix(.17, tip, pow(k, 3.));
      on = edge(d); hot = edge(d + .13 * tip);
    } else if (shape < 2.5) {
      float thick = .17 * min(1., .8 / vKind.z) * (1. - vAge) + .010, rough = .035 * sin(a * 9. + seed * 40.) + .025 * sin(a * 17. - seed * 21.), gap = smoothstep(.5, 1., vAge) * 1.3;
      float d = abs(r - .86 + rough * vAge) - thick * (.55 + .45 * sin(a * 3. + seed * 30.));
      on = edge(d) * step(gap, .55 + .5 * sin(a * 5. + seed * 50.) + .35 * sin(a * 11. + seed * 9.) + .25); hot = edge(d + thick * .55);
    } else if (shape < 3.5) { float w = pow(max(0., 1. - vAt.x * vAt.x), 1.4); on = edge(abs(vAt.y) - w); hot = edge(abs(vAt.y) - w * .52); }
    else if (shape < 4.5) {
      float d = -1.; for (int i = 0; i < 4; i++) { float t = 1.5708 * (float(i) + .6 * rnd(seed * 10. + float(i))) + .3; d = max(d, dot(vAt, vec2(cos(t), sin(t))) - .45 - .3 * rnd(seed * 7. + float(i))); }
      on = edge(d); hot = edge(max(d + .16, vAt.x * .6 - vAt.y)); rim = on - edge(d + .14);
    } else if (shape < 5.5) {
      float lump = r - .74 - .16 * abs(sin(a * 2.5 + seed * 20.)) - .06 * sin(a * 7. + seed * 60.), eaten = length(vAt - vec2(.25, -.3)) - mix(-.3, 1.5, smoothstep(.35, 1., vAge));
      on = edge(lump) * (1. - edge(eaten)); hot = on * edge(length(vAt - vec2(-.16, .2)) - .68);
    } else if (shape < 6.5) {
      float n = 30., cell = floor(a / 6.28318 * n), k = abs(fract(a / 6.28318 * n) - .5) * 2., from = .34 + .36 * rnd(cell + seed * 50.) + vAge * .35, to = .72 + .28 * rnd(cell * 3.1 + seed * 20.);
      float d = max(k - .75 * smoothstep(from, from + .18, r) * smoothstep(to, to - .5, r) * step(.35, rnd(cell * 7.7 + seed)), max(from - r, r - to));
      on = edge(d) * (1. - smoothstep(.5, 1., vAge)); hot = on * step(rnd(cell + 3.), .6);
    } else { float w = (1. - vAt.x) * .5; on = edge(abs(vAt.y) - w * w) * step(-1., vAt.x); hot = edge(abs(vAt.y) - w * w * .45); }
    float alpha = on * vTint.a;
    if (alpha < .01) discard;
    vec3 color = mix(vTint.rgb, vCore.rgb, hot); color = mix(color, vec3(.05, .03, .12), rim);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
  }`;
