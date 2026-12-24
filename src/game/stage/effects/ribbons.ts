// 劍光：沿著劍刃實際走過的路徑鋪一條新月。外緣是劍尖的軌跡，往外放大多少由連數決定。
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';

export type Spot = readonly [x: number, y: number];
export interface RibbonLook {
  /** 劍資料的 `light`：由亮到暗。 */
  readonly light: readonly [string, string, string];
  /** 外緣伸到劍長的幾倍，內緣從劍長的哪裡開始。 */
  readonly reach: number; readonly from: number;
  /** 畫完之後留多久，毫秒。 */
  readonly life: number;
  readonly alpha?: number;
  /** 只有幾條細線的外圈，疊在主光外面。 */
  readonly wire?: boolean;
}

const samples = 44, corners = samples * 2;
const color = new Color();
const curve = (a: number, b: number, c: number, d: number, t: number) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** 一道正在畫或正在消失的劍光。 */
export class Ribbon {
  private readonly path: { readonly from: Spot; readonly tip: Spot }[] = [];
  constructor(private readonly owner: Ribbons, private readonly slot: number, readonly look: RibbonLook, private readonly z: number) {}
  /** 劍現在的位置：刃的起點和劍尖。走得太近的點會略過。 */
  push(from: Spot, tip: Spot) {
    const last = this.path.at(-1);
    if (last && Math.hypot(last.tip[0] - tip[0], last.tip[1] - tip[1]) < .035) { if (this.path.length > 1) this.path[this.path.length - 1] = { from, tip }; }
    else this.path.push({ from, tip });
  }
  /** 照目前的路徑更新形狀。 */
  draw(now: number, done: boolean) { if (this.path.length > 1) this.owner.write(this.slot, this.path, this.look, this.z, now, done); }
  get length() { return this.path.length; }
}

export class Ribbons {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private next = 0;
  private until = 0;

  constructor(private readonly most: number, order: number) {
    const geometry = new BufferGeometry(), index: number[] = [], total = most * corners;
    for (let r = 0; r < most; r++) for (let i = 0; i < samples - 1; i++) { const a = r * corners + i * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    for (const [name, size] of [['position', 3], ['inner', 2], ['along', 4], ['bright', 3], ['middle', 4], ['deep', 4]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(total * size), size).setUsage(DynamicDrawUsage));
    geometry.setIndex(index);
    for (let i = 0; i < total; i++) geometry.attributes.along!.setZ(i, -1e9);
    this.mesh = new Mesh(geometry, new ShaderMaterial({ uniforms: { now: { value: 0 } }, vertexShader, fragmentShader, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  start(look: RibbonLook, z: number) { const slot = this.next; this.next = (slot + 1) % this.most; return new Ribbon(this, slot, look, z); }
  at(now: number) { this.mesh.material.uniforms.now!.value = now; this.mesh.visible = now <= this.until || !this.mesh.userData.warm; }
  clear() { this.until = 0; const { along } = this.mesh.geometry.attributes; for (let i = 0; i < along!.count; i++) along!.setZ(i, -1e9); (along as BufferAttribute).clearUpdateRanges(); along!.needsUpdate = true; }

  /** 把一條路徑均勻分成固定的段數寫進網格。 */
  write(slot: number, path: readonly { readonly from: Spot; readonly tip: Spot }[], { light, reach, from, life, alpha = 1, wire }: RibbonLook, z: number, now: number, done: boolean) {
    const attributes = this.mesh.geometry.attributes as Record<'position' | 'inner' | 'along' | 'bright' | 'middle' | 'deep', BufferAttribute>, { position, inner, along, bright, middle, deep } = attributes, base = slot * corners;
    const steps = [0];
    for (let i = 1; i < path.length; i++) steps.push(steps[i - 1]! + Math.hypot(path[i]!.tip[0] - path[i - 1]!.tip[0], path[i]!.tip[1] - path[i - 1]!.tip[1]));
    const long = steps.at(-1)!, shown = path.length > 1 && long > .05, [b, m, d] = light.map(value => color.set(value).toArray()) as [number[], number[], number[]];
    for (let i = 0, k = 0; i < samples; i++) {
      const u = i / (samples - 1), at = u * long;
      while (k < path.length - 2 && steps[k + 1]! < at) k++;
      const p = path[k]!, q = path[Math.min(k + 1, path.length - 1)]!, w = shown ? Math.min(1, Math.max(0, (at - steps[k]!) / Math.max(1e-6, steps[k + 1]! - steps[k]!))) : 0;
      // 取樣之間用平滑曲線接起來，揮得再快也沒有折角。
      const o = path[Math.max(0, k - 1)]!, r = path[Math.min(k + 2, path.length - 1)]!;
      const fx = curve(o.from[0], p.from[0], q.from[0], r.from[0], w), fy = curve(o.from[1], p.from[1], q.from[1], r.from[1], w), tx = curve(o.tip[0], p.tip[0], q.tip[0], r.tip[0], w) - fx, ty = curve(o.tip[1], p.tip[1], q.tip[1], r.tip[1], w) - fy;
      for (const side of [0, 1]) {
        const n = base + i * 2 + side;
        position.setXYZ(n, fx + tx * reach, fy + ty * reach, z);
        inner.setXY(n, fx + tx * from, fy + ty * from);
        along.setXYZW(n, u, side, shown ? now : -1e9, life);
        bright.setXYZ(n, b[0]!, b[1]!, b[2]!); middle.setXYZW(n, m[0]!, m[1]!, m[2]!, alpha); deep.setXYZW(n, d[0]!, d[1]!, d[2]!, (wire ? 2 : 0) + (done ? 1 : 0));
      }
    }
    this.until = Math.max(this.until, now + life);
    for (const slot of Object.values(attributes)) { slot.addUpdateRange(base * slot.itemSize, corners * slot.itemSize); slot.needsUpdate = true; }
  }
}

const vertexShader = `
  attribute vec2 inner; attribute vec4 along, middle, deep; attribute vec3 bright; uniform float now;
  varying vec2 vAt; varying vec3 vBright; varying vec4 vMiddle, vDeep; varying float vAge;
  void main() {
    float age = (now - along.z) / along.w, done = mod(deep.w, 2.);
    if (age >= 1. || age < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    // 新月：尾巴尖、中段最寬、頭又收尖。消失時內緣往外緣收，越來越細。
    float u = along.x, body = pow(sin(3.14159 * pow(u, 1.35)), .62) * mix(1., .86, u), thin = mix(1., .22, smoothstep(.12, 1., age));
    if (done < .5) body = pow(u, .8);
    vec2 p = mix(position.xy, mix(position.xy, inner, body * thin), along.y);
    // 揮完還往外飄一點，看得到力道
    p += (position.xy - inner) * .10 * (1. - pow(1. - age, 2.)) * done;
    vAt = vec2(u, along.y); vBright = bright; vMiddle = middle; vDeep = deep; vAge = age * done;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, position.z, 1.);
  }`;
const fragmentShader = `
  varying vec2 vAt; varying vec3 vBright; varying vec4 vMiddle, vDeep; varying float vAge;
  float rnd(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + vec2(1., 1.)), f.x), f.y); }
  void main() {
    float u = vAt.x, v = vAt.y, w = fwidth(v) * 1.2, a;
    vec3 c;
    // 順著揮動方向的長條紋，內側越來越破，像乾筆刷
    float hair = soft(vec2(u * 3.5 - vAge * 1.4, v * 15.)) * .62 + soft(vec2(u * 8., v * 34.)) * .38;
    if (vDeep.w > 1.5) {
      float line = abs(fract(v * 4.) - .5); a = smoothstep(.30, .22, line) * step(.42 + vAge * .6, hair + .25 * (1. - u)) * (1. - vAge); c = mix(vMiddle.rgb, vBright, .55);
    } else {
      float cut = mix(1.12, .30, v * v) - smoothstep(.15, 1., vAge) * mix(.75, 1.15, 1. - u);
      a = smoothstep(0., .09, cut - hair + .16);
      // 外緣一條深色收邊，淡色的劍在亮天空前才看得見；往內是白熱、劍色、深色
      c = mix(vBright, vMiddle.rgb, smoothstep(.27 - w, .27 + w, v + (hair - .5) * .16));
      c = mix(c, vDeep.rgb, smoothstep(.58 - w, .58 + w, v + (hair - .5) * .30));
      c = mix(vDeep.rgb * .8, c, smoothstep(.035, .035 + w, v));
      c = mix(c, vec3(1.), step(v, .22) * step(.035 + w, v) * (1. - vAge) * .75);
    }
    a *= vMiddle.a;
    if (a < .01) discard;
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a);
  }`;
