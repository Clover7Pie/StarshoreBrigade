import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { Effects } from '../../stage/effects/effects';
import type { Stage } from '../../stage/stage';

// 夜月的血：付血之後背後升起血月，狂暴的這一波一直掛著；暗傷吸到血時，血珠從首領身上飛回她胸口。
// 只有畫面。付幾血、什麼時候算狂暴、補幾血都由規則決定，這裡照著演。

type Spot = readonly [x: number, y: number, z: number];
const pale = '#ffd9e0', blood = '#e8173f', night = '#3b0620';
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const spring = (t: number) => { const k = clamp(t) - 1; return 1 + 2.2 * k * k * k + 1.2 * k * k; };
const some = (i: number, k: number) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453 % 1 + 1) % 1;

/** 血月升起來、退掉各多久，毫秒。 */
const rising = 420, setting = 320;
/** 血月的半徑是身高的幾倍；中心比胸口往後、往上多少倍身高。 */
const wide = .47, behind = .04, above = .17;
/** 同時最多幾顆血珠，一顆從首領飛回來多久：和她打完跳回來差不多同時到，血珠一路追著人。 */
const most = 48, flying = 660;

const plain = 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/** 一格一格跳的火舌，像手繪的。n 是第幾條。 */
const tongues = `
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float edge(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
  // 火舌之間的高度會跳，邊緣要照平滑的那個量算寬度，不然接縫會冒出細黑線
  float soft(float d, float by) { float w = 1.6 * fwidth(by); return smoothstep(w, -w, d); }
  // 兩側往內凹的尖舌，高矮寬窄都不一樣；每一條各跳各的
  float tongue(float u, float n, float beat) {
    float k = mod(floor(u * n), n), f = fract(u * n), at = .5 + .24 * sin(beat * 1.3 + k * 2.1), high = .30 + .70 * hash(k * 3.7 + floor(beat * .5 + hash(k) * 4.) * 17.);
    float side = f < at ? f / at : (1. - f) / (1. - at);
    return high * side * side * (1.6 - .6 * side);
  }`;

/** 背後的血月：暗色的圓、右上缺一塊的彎月，外緣竄著黑紅色的火舌。形狀本身就看得出來，不靠顏色。 */
const moonShader = `
  uniform float grow, beat, fade, dim; varying vec2 vAt; ${tongues}
  void main() {
    vec2 p = vAt * 1.6; float r = length(p), a = atan(p.y, p.x), u = a / 6.2831853 + .5;
    float bite = length(p - vec2(.30, .17) * grow) - mix(1., .73, grow), disc = r - 1., moon = max(disc, -bite);
    // 火舌只從月亮厚的那一側（左下到頂端）往上飄
    float side = smoothstep(-.55, .45, dot(normalize(p + 1e-4), normalize(vec2(-.8, .5)))), sway = u + .30 * min(r - 1., .42), lick = max(tongue(sway, 11., beat), .6 * tongue(sway + .031, 19., beat + 3.)) * side * grow;
    float flame = r - 1. - .52 * lick, ember = r - 1. - .32 * lick;
    vec3 c = vec3(.10, .01, .09); float alpha = soft(flame, r) * .92;
    c = mix(c, vec3(.72, .03, .15), soft(ember, r)); 
    // 圓的裡面：半透明的暗色，襯出前面的人；人不在就幾乎透明，才不會像少了什麼
    float inside = edge(disc); c = mix(c, vec3(.17, .02, .12), inside); alpha = mix(alpha, dim, inside);
    // 彎月本體：深色描邊、紅色、內側一道亮邊
    float on = edge(moon), body = edge(moon + .035), lit = body * edge(bite - .095);
    c = mix(c, vec3(.13, .01, .08), on); c = mix(c, mix(vec3(.98, .16, .28), vec3(.66, .02, .16), smoothstep(-.4, 1., -p.x * .5 - p.y * .8)), body);
    c = mix(c, vec3(1., .80, .82), lit); alpha = mix(alpha, 1., on);
    alpha *= fade; if (alpha < .01) discard;
    gl_FragColor = vec4(pow(c, vec3(2.2)), alpha);
    #include <colorspace_fragment>
  }`;
/** 腳邊往上竄的火。 */
const fireShader = `
  uniform float beat, fade; varying vec2 vAt; ${tongues}
  void main() {
    float u = vAt.x * .5 + .5, y = vAt.y * .5 + .5, round = 1. - vAt.x * vAt.x, bend = u + .05 * sin(y * 5. + beat * .7), lick = max(tongue(bend, 6., beat), .6 * tongue(bend + .04, 11., beat + 5.)) * (.35 + .65 * round), deep = tongue(bend + .07, 5., beat + 2.) * (.4 + .6 * round);
    float back = soft(y - deep, y), front = soft(y - lick * .72, y), hot = soft(y - lick * .32, y);
    vec3 c = mix(vec3(.12, .01, .09), vec3(.80, .04, .18), front); c = mix(c, vec3(1., .52, .56), hot);
    float alpha = max(back * .85, front) * smoothstep(0., .12, round) * fade; if (alpha < .01) discard;
    gl_FragColor = vec4(pow(c, vec3(2.2)), alpha);
    #include <colorspace_fragment>
  }`;

const sheet = (fragmentShader: string, order: number, uniforms: Record<string, { value: number }>) => {
  const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms, vertexShader: plain, fragmentShader }));
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false;
  return mesh;
};

/** 一顆血珠：從哪裡、彎去哪裡、飛多久。終點是她現在的胸口（或背後的月亮），人在跑也追得到。 */
interface Drop { readonly from: Spot; readonly bend: readonly [number, number]; readonly to: 'heart' | 'moon'; readonly wait: number; readonly life: number; readonly size: number; past: number }

class Drops {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly place = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage);
  private readonly shape = new InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(DynamicDrawUsage);
  readonly list: Drop[] = [];
  constructor() {
    const flat = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry();
    geometry.index = flat.index; geometry.setAttribute('position', flat.attributes.position!).setAttribute('place', this.place).setAttribute('shape', this.shape);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `attribute vec4 place; attribute vec2 shape; varying vec2 vAt;
        void main() { float c = cos(place.w), s = sin(place.w); vec2 p = position.xy * vec2(shape.x * shape.y, shape.x); vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(place.xyz + vec3(p.x * c - p.y * s, p.x * s + p.y * c, 0.), 1.); }`,
      // 圓頭尖尾，左上一點亮。外面一圈淺邊：首領也是紅的，沒有這圈就看不見。
      fragmentShader: `varying vec2 vAt; float edge(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
        void main() {
          float t = clamp(vAt.x * .5 + .5, 0., 1.), w = vAt.x > .45 ? sqrt(max(0., 1. - pow((vAt.x - .45) / .55, 2.))) : pow(t / .725, 1.6), d = abs(vAt.y) - w * .92;
          float on = edge(d); if (on < .01) discard;
          vec3 c = mix(vec3(1., .93, .95), vec3(.86, .02, .16), edge(d + .30)); c = mix(c, vec3(1., .82, .84), edge(length((vAt - vec2(.48, .22)) * vec2(1.6, 1.)) - .26));
          gl_FragColor = vec4(pow(c, vec3(2.2)), on);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4.5; this.mesh.visible = false;
  }
  add(drop: Omit<Drop, 'past'>) { if (this.list.length < most) this.list.push({ ...drop, past: 0 }); }
  /** heart 和 moon 是現在的位置。回傳有沒有哪一顆剛到胸口。 */
  draw(ms: number, heart: Spot, moon: Spot) {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i]!.past += ms) >= this.list[i]!.wait + this.list[i]!.life) this.list.splice(i, 1);
    for (const { from, bend, to, wait, life, size, past } of this.list) {
      if (past < wait) continue;
      const t = (past - wait) / life, end = to === 'heart' ? heart : moon, spot = (t: number) => {
        // 先往外甩，再越飛越快地被吸過去
        const k = t ** 1.5, m = 1 - k;
        return [m * m * from[0] + 2 * m * k * (from[0] + bend[0]) + k * k * end[0], m * m * from[1] + 2 * m * k * (from[1] + bend[1]) + k * k * end[1], from[2] + (end[2] - from[2]) * k] as const;
      };
      const [x, y, z] = spot(t), [px, py] = spot(Math.max(0, t - .06)), [nx, ny] = spot(Math.min(1, t + .06)), fast = Math.hypot(nx - px, ny - py);
      this.place.setXYZW(n, x, y, z + .2, Math.atan2(ny - py, nx - px)); this.shape.setXY(n, size * Math.min(1, t * 9), 1.25 + Math.min(2.6, fast * 2.2));
      n++;
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0;
    if (n) this.place.needsUpdate = this.shape.needsUpdate = true;
  }
}

/** 夜月那一席要用的畫面。 */
export class Blood {
  readonly root = new Group();
  private readonly moon = sheet(moonShader, 1.9, { grow: { value: 0 }, beat: { value: 0 }, fade: { value: 1 }, dim: { value: .4 } });
  private readonly fire = sheet(fireShader, 2.5, { beat: { value: 0 }, fade: { value: 1 } });
  private readonly drops = new Drops();
  private on = false;
  /** 升起來過了多久；退掉過了多久。 */
  private past = 0; private gone = setting;
  private time = 0;
  /** 補到的血，等血珠飛到才寫。 */
  private readonly due: { left: number; readonly healed: number; readonly show: () => void }[] = [];
  /** 上一格她的胸口在哪、多高，效果接得上。 */
  private heart: Spot = [0, 0, 0]; private tall = 2.3;
  /** 她平常站的位置，胸口高。血月掛在這裡：人衝上去打，月亮還留在原位，隨時看得到。 */
  private post: Spot = [0, 0, 0];

  constructor(private readonly stage: Stage, private readonly effects: Effects) { this.root.add(this.moon, this.fire, this.drops.mesh); }

  get raging() { return this.on; }
  private get disc(): Spot { const [x, y, z] = this.post, { tall } = this; return [x - behind * tall, y + above * tall, z - .05]; }

  /** 照戰況：這一波是不是狂暴。開了一直掛著，換波或倒下就退掉。 */
  sync(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    if (on) this.past = 0; else this.gone = 0;
  }
  /** 付血的那一刻：幾滴血升到背後，化成血月。 */
  pay([x, y, z]: Spot, post: Spot, tall: number, cost: number) {
    this.heart = [x, y, z]; this.post = post; this.tall = tall;
    for (let i = 0; i < cost * 4; i++) { const s = some(i, 1) * 2 - 1; this.drops.add({ from: [x + s * .2 * tall, y - .1 * tall + .2 * some(i, 2), z], bend: [s * .55 * tall, .34 * tall], to: 'moon', wait: 14 * i, life: 250 + 60 * some(i, 3), size: .07 + .05 * some(i, 4) }); }
    const [mx, my, mz] = this.disc;
    this.effects.under({ shape: 'star', at: [mx, my, mz], life: 360, wait: 120, size: tall * .95, angle: .2, core: blood, tint: night });
    this.effects.add({ shape: 'ring', at: [mx, my, z + .1], life: 460, wait: 190, size: tall * .8, core: pale, tint: blood });
    this.effects.under({ shape: 'ring', at: [x, .06, z], life: 520, wait: 120, size: tall * .85, flat: .2, core: pale, tint: blood });
    for (let i = 0; i < 14; i++) { const s = some(i, 5) * 2 - 1; this.effects.add({ shape: 'shard', at: [mx + s * tall * .4, my - tall * .2, z + .1], life: 420 + 220 * some(i, 6), wait: 170, size: .05 + .06 * some(i, 7), fly: [s * 3.4, 2.4 + 3.2 * some(i, 8)], fall: 6, drag: 1.4, angle: i, spin: 7 * s, core: blood, tint: night }); }
    this.stage.flash(.12, .16, '#ff5a70');
  }
  /** 狂暴時的暗傷打中：交叉的兩道血月斬疊在原本的刀光上。 */
  slash(x: number, y: number, z: number, angle: number, tier: number, mine: boolean) {
    const k = (mine ? 1 : .62) * (1 + .1 * Math.min(4, tier));
    for (const [i, turn] of [.42, -.42].entries()) {
      this.effects.add({ shape: 'cut', at: [x + .15, y, z + .06], life: 300, wait: 40 * i, size: .16 * k, long: 9.5, angle: angle + turn, core: night, tint: night });
      this.effects.add({ shape: 'cut', at: [x + .15, y, z + .08], life: 270, wait: 40 * i, size: .10 * k, long: 14, angle: angle + turn, core: '#ff9aa8', tint: blood });
    }
  }
  /**
   * 有效的暗傷：血珠從打中的地方飛回來。healed 是補到幾血，到了才由 show 寫出數字；
   * 還沒累積到補血時只有兩三小滴，看得出在吸，不會誤以為已經補了。
   */
  drink([x, y, z]: Spot, healed: number, show: () => void) {
    const many = healed ? Math.min(10, 5 + healed * 2) : 2;
    for (let i = 0; i < many; i++) { const s = some(i, 11) * 2 - 1; this.drops.add({ from: [x + s * .5, y + .4 * (some(i, 12) - .5), z], bend: [-.4 - 1.5 * some(i, 13), 1.5 * s + 1], to: 'heart', wait: 34 * i, life: flying - 40 + 80 * some(i, 14), size: (healed ? .115 : .085) + .05 * some(i, 15) }); }
    if (healed) this.due.push({ left: flying, healed, show });
  }

  /** 每格一次。at 是她現在的胸口，post 是她平常站的位置，away 是她人不在那裡。 */
  update(ms: number, at: Spot, post: Spot, tall: number, away: boolean) {
    this.heart = at; this.post = post; this.tall = tall;
    this.time += this.stage.calm ? 0 : ms;
    if (this.on) this.past += ms; else this.gone = Math.min(setting, this.gone + ms);
    this.moon.visible = this.on || this.gone < setting;
    this.fire.visible = this.moon.visible && !away;
    if (this.moon.visible) {
      const t = clamp((this.past - 110) / rising), fade = this.on ? 1 : 1 - this.gone / setting, beat = Math.floor(this.time / 85), { grow, beat: step, fade: left, dim } = this.moon.material.uniforms, [x, y, z] = this.disc;
      grow!.value = 1 - (1 - t) ** 3; step!.value = beat; left!.value = fade * clamp(t * 4); dim!.value += ((away ? .04 : .4) - dim!.value) * Math.min(1, ms / 120);
      this.moon.position.set(x, y, z); this.moon.rotation.z = (1 - t) * -.9;
      this.moon.scale.setScalar(tall * wide * 1.6 * (.5 + .5 * spring(t)) * (1 + .12 * (1 - fade)));
      this.fire.material.uniforms.beat!.value = beat; this.fire.material.uniforms.fade!.value = fade * t;
      this.fire.scale.set(tall * .30, tall * .15 * t, 1); this.fire.position.set(at[0] - .06 * tall, at[1] - .52 * tall + tall * .15 * t - .03, z + .12);
    }
    this.drops.draw(ms, at, this.disc);
    for (const item of this.due) if ((item.left -= ms) <= 0) {
      const [x, y, z] = at;
      this.effects.add({ shape: 'ring', at: [x, y, z + .15], life: 380, size: tall * .42, core: pale, tint: blood });
      this.effects.add({ shape: 'star', at: [x, y, z + .15], life: 260, size: tall * .26, angle: .3, core: '#ffffff', tint: '#ff5a78' });
      item.show();
    }
    for (let i = this.due.length - 1; i >= 0; i--) if (this.due[i]!.left <= 0) this.due.splice(i, 1);
  }
  /** 首領倒下：月亮退掉，已經飛出來的血珠照樣飛到。 */
  settle() { this.sync(false); }
  /** 開新的一波、重試或離開：全部收掉。 */
  clear() { this.on = false; this.gone = setting; this.due.length = 0; this.drops.list.length = 0; }
}
