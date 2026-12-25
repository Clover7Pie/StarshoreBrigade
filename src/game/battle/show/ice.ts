import { DynamicDrawUsage, Group, InstancedBufferAttribute, type InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { Effects } from '../../stage/effects/effects';
import type { Stage } from '../../stage/stage';
import { crystalLight, crystalShape } from '../../summon/crystal';

// 雪乃的冰：大招立起一面冰晶護盾，反擊時冰柱沿著地面竄到首領腳下。
// 只有畫面。什麼時候發動、多痛、守幾張都由規則決定，這裡照著演。

type Spot = readonly [x: number, y: number, z: number];
const pale = '#e9fbff', ice = '#4bb6ef';
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** 伸出來時衝過頭一點再彈回來。 */
const spring = (t: number) => { const k = clamp(t) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
const some = (i: number, k: number) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453 % 1 + 1) % 1;

/** 護盾立起來、碎掉各多久，毫秒。 */
const rising = 430, breaking = 260;
/** 冰柱：最後一根竄出來之後站多久、碎掉多久。 */
const standing = 430, melting = 300;
/** 沿著地面一路竄過去的根數，以及首領腳下那一叢。 */
const trail = 9, cluster = 8;
/** 護盾立在她前面多遠。再遠就會擋住前面的隊友。 */
const ahead = .66;
/** 護盾腳邊的小冰柱。 */
const feet = 6;

interface Pillar { x: number; z: number; thick: number; tall: number; lean: number; seed: number; up: number; fade: number }

class Pillars {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly place: InstancedBufferAttribute;
  private readonly shape: InstancedBufferAttribute;
  constructor(readonly most: number, order: number) {
    const geometry = crystalShape();
    this.place = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); this.shape = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage);
    geometry.setAttribute('place', this.place).setAttribute('shape', this.shape);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `attribute vec4 place, shape; attribute vec3 edge; varying vec3 vN, vV, vE; varying float vY, vA, vSeed;
        void main() {
          float c = cos(place.w), s = sin(place.w); mat3 m = mat3(c, -s, 0., s, c, 0., 0., 0., 1.);
          vec3 p = m * (position * vec3(shape.x, shape.y, shape.x)); vN = m * normal; vY = position.y; vE = edge; vA = shape.z; vSeed = shape.w;
          vec4 world = modelMatrix * vec4(place.xyz + p, 1.); vV = normalize(cameraPosition - world.xyz); gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `varying vec3 vN, vV, vE; varying float vY, vA, vSeed; ${crystalLight}
        void main() {
          float face; vec3 c = crystal(vec3(.24, .66, .96), vec3(.05, .20, .78), vN, vV, vY, vE, vSeed * 1.6 - .2, .9, face);
          gl_FragColor = vec4(mix(c, vec3(1.), 1. - vA), vA * (.88 + .12 * face));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  draw(list: readonly Pillar[]) {
    const shown = list.filter(({ up, fade }) => up > .01 && fade > .01).sort((a, b) => a.z - b.z);
    shown.forEach(({ x, z, thick, tall, lean, seed, up, fade }, i) => { this.place.setXYZW(i, x, -.04, z, lean); this.shape.setXYZW(i, thick * Math.min(1, up * 1.4), tall * up, fade, seed); });
    this.mesh.geometry.instanceCount = shown.length; this.mesh.visible = shown.length > 0;
    this.place.needsUpdate = this.shape.needsUpdate = true;
  }
}

/** 一面冰晶護盾：六角小片從中間往外拼起來。 */
class Shield {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  /** 立起來過了幾毫秒；碎掉過了幾毫秒，還沒碎是 null。 */
  private past = 0; private gone: number | null = null;
  up = false;
  /** 她衝出去打的時候盾留在原地，淡下來不搶戲。 */
  faint = 1;
  constructor() {
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: 2,
      uniforms: { grow: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, broken: { value: 0 }, faint: { value: 1 }, rest: { value: 0 } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float grow, time, flash, broken, faint, rest; varying vec2 vAt;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        /** 尖端朝上的六角形，離邊多遠（裡面是正的）。 */
        float hex(vec2 p, float r) { p = abs(p); return r - max(p.x, dot(p, vec2(.5, .8660254))); }
        float bar(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
        void main() {
          vec2 p = vAt * vec2(1., 1.04), s = vec2(1., 1.7320508); float size = .235, rim = hex(p, .86);
          // 六角格子
          vec2 q = p / size, a = mod(q, s) - s * .5, b = mod(q - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b, id = q - g;
          float far = length(id * size), k = clamp((grow * 1.7 - far * .75 - .12 * hash(id)) / .32, 0., 1.), pop = 1. + .35 * sin(k * 3.1416);
          float tile = hex(g, .5 * min(1., k * 1.25)), seam = smoothstep(.0, .05, tile), line = smoothstep(.075, .02, tile) * step(0., tile);
          // 一片一片深淺不同，斜著受光
          float tone = hash(id + 3.7), light = .5 + .5 * dot(normalize(vec2(-.6, .8)), g * 1.6) ;
          vec3 c = mix(vec3(.10, .38, .90), vec3(.45, .82, 1.), .25 + .45 * light + .25 * tone); c = mix(c, vec3(1.), .55 * line);
          // 中間的雪花
          float turn = mod(atan(p.x, p.y) + .5235988, 1.0471976) - .5235988; vec2 w = vec2(cos(turn), abs(sin(turn))) * length(p);
          float flake = min(bar(w, vec2(0.), vec2(.50, 0.)), min(bar(w, vec2(.20, 0.), vec2(.29, .10)), bar(w, vec2(.33, 0.), vec2(.44, .12)))), drawn = smoothstep(.45, .95, grow);
          float mark = smoothstep(.030, .018, flake) * drawn, halo = exp(-flake * 16.) * drawn;
          // 外框和一道斜斜滑過去的光
          float frame = smoothstep(.0, .012, rim) * smoothstep(.075, .055, rim), sweep = smoothstep(.16, 0., abs(p.x * .8 + p.y * .6 - (fract(time * .32) * 5. - 1.6)));
          float inside = smoothstep(0., .012, rim), v = seam * step(.001, k) * inside;
          float alpha = v * (.36 + .16 * tone + .5 * line + .22 * (pop - 1.) * 2.) + sweep * .28 * v;
          c += vec3(.65, .85, 1.) * (halo * .45 + sweep * .35);
          c = mix(c, vec3(1.), max(mark, frame * .85)); alpha = max(alpha, max(mark * .95, frame * smoothstep(.55, 1., grow)));
          alpha = max(alpha, halo * .35 * inside);
          // 立好之後變透，後面的隊友才看得清楚
          alpha *= mix(1., .30 + .55 * max(frame, .25 * line) + .28 * mark, rest);
          // 碎掉：整面先亮，再一片一片消失
          c = mix(c, vec3(1.), clamp(flash, 0., 1.)); alpha = mix(alpha, inside * .95 * step(.001, k), clamp(flash, 0., 1.) * .8);
          alpha *= 1. - smoothstep(0., .35, broken * 1.35 - hash(id + 1.9)); alpha *= faint;
          if (alpha < .004) discard;
          gl_FragColor = vec4(c, alpha);
          #include <colorspace_fragment>
        }`,
    }));
    // 朝首領那一側斜著立，看得出是擋在她前面的一面牆。
    this.mesh.rotation.y = -.55; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  raise() { this.up = true; this.faint = 1; this.past = 0; this.gone = null; }
  crack() { if (this.up) { this.up = false; this.gone = 0; } }
  drop() { this.up = false; this.gone = null; this.mesh.visible = false; }
  /** 長出來多少，腳邊的冰柱一起。 */
  get grown() { return this.up ? clamp(this.past / rising) : 0; }
  get left() { return this.gone === null ? 1 : 1 - clamp(this.gone / breaking); }
  draw(ms: number, [x, y, z]: Spot, tall: number, away: boolean) {
    this.faint += ((away ? .32 : 1) - this.faint) * (1 - Math.exp(-ms / 90));
    this.past += ms;
    if (this.gone !== null && (this.gone += ms) >= breaking) this.gone = null, this.mesh.visible = false;
    this.mesh.visible = this.up || this.gone !== null;
    if (!this.mesh.visible) return;
    const { grow, time, flash, broken, faint, rest } = this.mesh.material.uniforms, t = clamp(this.past / rising);
    faint!.value = this.faint; grow!.value = 1 - (1 - t) ** 2; time!.value = this.past / 1000;
    flash!.value = this.gone === null ? .75 * Math.exp(-Math.max(0, this.past - rising) / 90) * (t >= 1 ? 1 : 0) : 1 - clamp(this.gone / breaking) * .6;
    rest!.value = this.gone === null ? clamp((this.past - rising - 160) / 420) : 0;
    broken!.value = this.gone === null ? 0 : clamp(this.gone / breaking);
    this.mesh.position.set(x + ahead, y + tall * .02, z + .2);
    this.mesh.scale.setScalar(tall * .49 * (.86 + .14 * spring(t * 1.2)));
  }
}

/** 一次反擊：規則時間的 from～hit 之間冰柱竄過去，hit 那一刻首領腳下整叢冒出來。 */
interface Lance { readonly from: number; readonly hit: number; readonly start: Spot; readonly end: Spot; past: number; struck: boolean }

/** 會被冰晶護盾罩住、會反擊的那一席要用的畫面。 */
export class Ice {
  readonly root = new Group();
  private readonly shield = new Shield();
  private readonly pillars = new Pillars(trail + cluster + feet, 3);
  private lance: Lance | null = null;
  constructor(private readonly stage: Stage, private readonly effects: Effects) { this.root.add(this.pillars.mesh, this.shield.mesh); this.pillars.mesh.visible = false; }

  get shielded() { return this.shield.up; }
  /** 冰晶護盾立起來。cards 是多守幾張，也就是有幾道冰光飛進來。 */
  raise([x, y, z]: Spot, tall: number, cards: number) {
    this.shield.raise();
    const at = [x + ahead, y, z + .2] as const;
    for (let i = 0; i < Math.min(8, Math.max(1, cards)); i++) {
      // 每張冰牌化成一道冰光，從身後繞進盾裡。
      const a = Math.PI * (.62 + .76 * (i + .5) / Math.max(1, cards)), far = 2.1 + .3 * (i % 2), wait = 26 * i, life = 230;
      this.effects.add({ shape: 'cut', at: [at[0] + Math.cos(a) * far * .5, at[1] + Math.sin(a) * far * .5, at[2]], life, wait, size: .06, long: far / .06 * .8, angle: a + Math.PI, core: '#ffffff', tint: ice });
      this.effects.add({ shape: 'star', at: [at[0] + Math.cos(a) * far, at[1] + Math.sin(a) * far, at[2]], life: 220, wait, size: .34, angle: i, core: '#ffffff', tint: ice });
    }
    this.effects.under({ shape: 'ring', at: [x + .3, .12, z], life: 520, size: 1.7, core: pale, tint: ice });
    this.effects.under({ shape: 'star', at: [x + .2, y, z], life: 340, size: 1.9, angle: .3, core: pale, tint: '#2f8fe8' });
    this.effects.add({ shape: 'ring', at, life: 420, wait: rising - 90, size: tall * .72, core: '#ffffff', tint: ice });
    this.effects.add({ shape: 'star', at: [at[0] - .2, at[1] + tall * .3, at[2] + .1], life: 300, wait: rising - 40, size: .62, angle: .2, core: '#ffffff', tint: '#9fe2ff' });
    this.powder([x + .4, .25, z + .1], 12, 1.7);
    this.stage.flash(.16, .16, '#bfeaff');
  }
  /** 首領打在盾上：盾碎，冰片往首領那邊噴；沒守住的話是被往後打碎。 */
  crack([x, y, z]: Spot, tall: number, held: boolean) {
    if (!this.shield.up) return;
    this.shield.crack();
    const way = held ? 1 : -1;
    for (let i = 0; i < 24; i++) {
      const s = some(i, 1) * 2 - 1, t = some(i, 2) * 2 - 1;
      this.effects.add({ shape: 'shard', at: [x + ahead + s * .35, y + t * tall * .42, z + .3], life: 460 + 320 * some(i, 3), wait: 14 * (i % 4), size: .10 + .13 * some(i, 4), fly: [way * (2.4 + 4.5 * some(i, 5)), 1.4 + t * 2.4 + 2 * some(i, 6)], fall: 11, drag: 1, angle: i, spin: 9 * s, core: i % 3 ? pale : '#ffffff', tint: ice });
    }
    this.effects.add({ shape: 'ring', at: [x + ahead, y, z + .3], life: 340, size: tall * .8, core: '#ffffff', tint: ice });
  }
  /** 反擊排好了：規則時間 hit 的那一刻要打中。 */
  aim(now: number, hit: number, start: Spot, end: Spot) { this.lance = { from: Math.min(now, hit - 1), hit, start, end, past: 0, struck: false }; }
  /** 反擊打中的那一刻。 */
  burst() {
    const { lance } = this;
    if (!lance) return;
    lance.struck = true;
    const [x, , z] = lance.end;
    this.effects.under({ shape: 'ring', at: [x, .15, z], life: 460, size: 2.7, core: pale, tint: ice });
    this.effects.under({ shape: 'star', at: [x, 1.2, z], life: 300, size: 2.8, angle: .25, core: pale, tint: '#2f8fe8' });
    for (let i = 0; i < 16; i++) { const s = some(i, 1) * 2 - 1; this.effects.add({ shape: 'shard', at: [x + s * 1.3, .4 + some(i, 2), z + .2], life: 520 + 260 * some(i, 3), size: .08 + .12 * some(i, 4), fly: [s * 3.4, 4.2 + 3.6 * some(i, 5)], fall: 13, drag: .8, angle: i, spin: 8 * s, core: pale, tint: ice }); }
    this.powder([x, .3, z + .2], 16, 2.6);
  }
  private powder([x, y, z]: Spot, n: number, wide: number) {
    for (let i = 0; i < n; i++) { const s = some(i, 7) * 2 - 1; this.effects.under({ shape: 'puff', at: [x + s * wide * .5, y, z], life: 460 + 260 * some(i, 8), wait: 12 * (i % 5), size: .20 + .22 * some(i, 9), fly: [s * 2.2, .5 + 1.1 * some(i, 6)], drag: 3, core: '#ffffff', tint: '#a9ddf8' }); }
  }

  /** 每格一次。rule 是規則時間，ms 是過了多少畫面時間；at 是她站位上的胸口，盾立在那前面；away 是她人不在那裡；tall 是身高。 */
  update(rule: number, ms: number, at: Spot, tall: number, away: boolean) {
    const { shield, lance } = this, all: Pillar[] = [], [x, y, z] = at;
    shield.draw(ms, at, tall, away);
    if (shield.mesh.visible) for (let i = 0; i < feet; i++) {
      const k = i / (feet - 1) * 2 - 1, up = shield.up ? spring(shield.grown * 1.5 - some(i, 1) * .5) : 1;
      all.push({ x: x + ahead + k * .58, z: z + .24 + .05 * (i % 2), thick: .085 + .05 * some(i, 2), tall: .34 + .42 * some(i, 3) * (1 - .4 * Math.abs(k)), lean: k * .42, seed: some(i, 4), up: shield.grown || !shield.up ? up : 0, fade: shield.left * shield.faint });
    }
    if (lance) {
      if (lance.struck) lance.past += ms;
      if (lance.past > standing + melting || !lance.struck && rule > lance.hit + 400) this.lance = null;
      else {
        const { start, end } = lance, run = clamp((rule - lance.from) / (lance.hit - lance.from)) * 1.02, melt = clamp((lance.past - standing) / melting);
        for (let i = 0; i < trail; i++) {
          // 越靠近首領越大根，往前倒；走在前面的先碎。
          const k = (i + .6) / trail, up = spring((run - k * .86) / .16), fade = 1 - clamp((lance.past - 120 - i * 26) / 240);
          all.push({ x: start[0] + (end[0] - 1.3 - start[0]) * k, z: start[2] + (end[2] - start[2]) * k + (i % 2 ? .16 : -.12), thick: .09 + .10 * k, tall: (.45 + 1.0 * k) * (.82 + .36 * some(i, 5)), lean: .58 - .12 * some(i, 6), seed: some(i, 7), up: run > k * .86 ? Math.max(0, up) : 0, fade });
        }
        if (lance.struck) for (let i = 0; i < cluster; i++) {
          const k = i / (cluster - 1) * 2 - 1, near = i % 2;
          all.push({ x: end[0] + k * 1.55, z: end[2] + .1 + near * .25, thick: .16 + .10 * some(i, 8), tall: (near ? 1.35 : 2.5) * (1 - .38 * Math.abs(k)) * (.85 + .3 * some(i, 9)), lean: k * .62, seed: some(i, 3), up: spring((lance.past - 14 * (i % 3)) / 130), fade: 1 - melt });
        }
      }
    }
    if (all.length || this.pillars.mesh.visible) this.pillars.draw(all);
  }
  /** 首領倒下：盾收起來；已經打中的冰柱照樣演完，還沒到的不用再竄。 */
  settle() { this.shield.drop(); if (!this.lance?.struck) this.lance = null; }
  /** 開新的一波、有人倒下或離開：全部收掉。 */
  clear() { this.shield.drop(); this.lance = null; this.pillars.draw([]); }
}
