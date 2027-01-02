import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DstAlphaFactor, DynamicDrawUsage, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture, Vector2, Vector3, ZeroFactor } from 'three';
import { mix, smooth } from '../puppet/skeleton';
import type { Stage } from '../stage/stage';
import type { Standee } from '../stage/standee';
import { CalmSkin } from './calm';
import { EffectMesh } from './effect-mesh';
import type { EffectNow } from './effects';
import { type BossPlay, BossPlayer } from './player';
import { BossSkeleton } from './skeleton';
import { type Loose, type Skin, skins } from './skins';
import type { BossDef, BossLayout, Moment, ShowLayout } from './types';

/**
 * 會動的首領。整隻一次畫完，原點是腳下正中央：
 *
 *     const boss = await loadBoss(scope, 'crab');
 *     boss.join(stage, { x: 3.8, z: -2 });
 *     boss.play('claws', { ms: 1200, on: moment => … });
 *     boss.advance(經過的毫秒);      // 每格一次，會連站位、離地高度和畫面一起更新
 *     boss.form(2);                  // 換到第三階；第二個參數是花多久（毫秒）
 *     boss.evolve(2);                // 換階的演出，外觀會在演出裡換好
 *     boss.plates(new Set(['slab-1'])); // 打掉這幾片，沒列的長回來；要先寫進骨架的 `plates`
 *     boss.sky(1, 800);              // 天象換成月蝕（0 是日蝕），只有寫了 `signs` 的首領會變
 *     boss.play('defeat');           // 被打倒，播完停在平靜的待機
 *     boss.dispose();
 *
 * 用 `loadBoss` 載入時，scope 釋放就會一起收掉，不必自己呼叫 `dispose()`。
 */
export class Boss {
  readonly player: BossPlayer;
  readonly skeleton: BossSkeleton;
  readonly root = new Group();
  /** 零件互相投下的影子。低畫質時關掉。 */
  shading = true;
  private readonly skins: readonly Skin[];
  private readonly mesh: Mesh<BufferGeometry, ShaderMaterial[]>;
  private readonly spots: BufferAttribute;
  private readonly cover: BufferAttribute;
  private readonly look = { grade: { value: new Vector3(1, 1, 0) }, shine: { value: new Vector2(1, 0) }, sky: { value: new Vector3(1, 0, 1) } };
  /** 腳底不動，照階段放大整隻。 */
  private size = 1;
  /** 這一階的體型是第一階的幾倍；`shrink` 是矮畫面再縮小幾倍，改了下一格就生效。 */
  grown = 1;
  /** 各階再放大幾倍，乘在體型上，換階時跟著外觀一起慢慢變。圖鑑用它把每一階都放到剛好；要在 `join()` 前給。 */
  stature: readonly number[] = [];
  shrink = 1;
  private flat = 0;
  /** 剛被打中，整隻往下壓扁多少，0～1。馬上生效，定格中也看得到；體型同時在變也對得上。 */
  get squash() { return this.flat; }
  set squash(amount: number) { if (amount !== this.flat) { this.flat = amount; this.enlarge(); } }
  /** 天象：0 是日蝕、1 是月蝕；正在換的話從哪裡換到哪裡。 */
  private moon = 0;
  private turning: { readonly from: number; readonly to: number; readonly ms: number; past: number } | null = null;
  /** 每一階的光色，有寫 `shine.tints` 才有。 */
  private readonly tints: readonly Color[] | null;
  private readonly forms = [1, 0, 0, 0];
  private change: { readonly from: readonly number[]; readonly to: number; readonly ms: number; past: number } | null = null;
  /** 正在演的換階：外觀跟著那個動作的時間換。 */
  private evolving: { readonly action: string; readonly from: readonly number[]; readonly to: number } | null = null;
  private readonly calm: CalmSkin | null = null;
  private effects: EffectMesh | null = null;
  private named: ReadonlyMap<string, EffectNow> = new Map();
  private lit = false;
  private time = 0;
  /** 打掉的零件掉下來多久、剛長回來的長了多久（毫秒）。完好的不記。 */
  private readonly loose = new Map<string, { fell: number } | { grew: number }>();
  private stand: { readonly stage: Stage; readonly standee: Standee; x: number; z: number } | null = null;
  private scale: number;

  constructor(readonly def: BossDef, private readonly layout: BossLayout, map: Texture, on?: (moment: Moment, action: string, ms: number) => void, private readonly show?: { readonly layout: ShowLayout; readonly map: Texture }) {
    this.tints = def.shine?.tints?.map(tint => new Color(tint)) ?? null;
    const { rig } = def, skeleton = this.skeleton = new BossSkeleton(layout, rig);
    this.player = new BossPlayer(skeleton, def.actions, on);
    this.skins = skins(layout, skeleton);
    this.scale = def.height / rig.tall;
    // 全部的層放進同一個網格：順序就是前後，一次畫完；只有投影要換材質。
    const total = this.skins.reduce((sum, { count }) => sum + count, 0), uv = new Float32Array(total * 2), kind = new Float32Array(total), sign = new Float32Array(total), index: number[] = [], geometry = new BufferGeometry(), starts: number[] = [];
    const casts = rig.casts.map(cast => ({ ...cast, first: this.skins.findIndex(({ art }) => cast.parts.includes(art.id)) }));
    const faces = ({ quads }: Skin, start: number) => { for (const [a, b, c, d] of quads) index.push(start + a, start + d, start + b, start + b, start + d, start + c); };
    let at = 0, drawn = 0;
    for (const skin of this.skins) { starts.push(at); uv.set(skin.uv, at * 2); kind.fill(skin.art.kind === 'glow' ? 1 : skin.art.kind ? 2 : skin.art.lamp ? -1 : 0, at, at + skin.count); sign.fill(signed(skin.art, rig.eyes), at, at + skin.count); at += skin.count; }
    const group = (material: number) => { if (index.length > drawn) geometry.addGroup(drawn, index.length - drawn, material); drawn = index.length; };
    this.skins.forEach((skin, i) => {
      casts.forEach(({ parts, first }, n) => { if (first !== i) return; group(0); this.skins.forEach((other, k) => { if (parts.includes(other.art.id)) faces(other, starts[k]!); }); group(n + 1); });
      faces(skin, starts[i]!);
    });
    group(0);
    this.spots = new BufferAttribute(new Float32Array(total * 3), 3).setUsage(DynamicDrawUsage);
    this.cover = new BufferAttribute(new Float32Array(total), 1).setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', this.spots).setAttribute('uv', new BufferAttribute(uv, 2)).setAttribute('cover', this.cover).setAttribute('kind', new BufferAttribute(kind, 1)).setAttribute('sign', new BufferAttribute(sign, 1)).setIndex(index);
    const mixing = { side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendDst: OneMinusSrcAlphaFactor } as const;
    this.mesh = new Mesh(geometry, [
      new ShaderMaterial({ ...mixing, blendSrc: OneFactor, uniforms: { map: { value: map }, shift: { value: new Vector2() }, tint: { value: new Color(def.shine?.tint ?? '#46d7ff') }, ...def.signs ? { tints: { value: [def.signs.sun, def.signs.moon, def.signs.core].map(color => new Color(color)) } } : {}, ...this.look }, defines: def.signs ? { SIGNS: 1 } : def.shine?.warm ? { WARM: 1 } : def.shine?.ice ? { ICE: 1 } : def.shine?.rose ? { ROSE: 1 } : def.shine?.berry ? { BERRY: 1 } : def.shine?.lamp ? { LAMP: 1 } : {}, vertexShader, fragmentShader: paint }),
      // 只加深已經有圖的地方，不會超出輪廓。
      ...rig.casts.map(({ by, power }) => new ShaderMaterial({ ...mixing, blendSrc: DstAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, uniforms: { map: { value: map }, shift: { value: new Vector2(...by) }, power: { value: power } }, vertexShader, fragmentShader: shade })),
    ]);
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    if (show?.layout.calm) this.root.add((this.calm = new CalmSkin(show.layout, show.layout.calm, rig, show.map)).mesh);
    this.resize(def.height);
    this.draw();
  }

  /** 交給 `stage.stand()` 的規格。一般用 `join()` 就好。 */
  standing(height = this.def.height) {
    this.resize(height);
    const { side, up, down } = this.skeleton.rig.room, tall = up + down, most = this.scale * Math.max(1, ...this.forms.map((_, i) => this.build(i)));
    return { art: this.root, layered: true, width: side * 2 * most, height: tall * most, foot: down / tall };
  }
  /** 站上場。之後 `advance()` 會自己更新站位，也會跟著舞台的簡化演出和畫質。 */
  join(stage: Stage, { x, z = 0, height = this.def.height }: { readonly x: number; readonly z?: number; readonly height?: number }): Standee {
    this.leave();
    const standee = stage.stand(this.standing(height));
    // 腳下那灘水比腳底低，照實際深度會被沙灘切成平的一刀；把整張圖的深度往前挪，水才蓋得到沙上。
    // 要挪多少看深度緩衝：約 6 公尺，前景的角色仍然照順序畫在前面。
    const { material } = standee.root.children.at(-1) as Mesh<BufferGeometry, ShaderMaterial>;
    Object.assign(material, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -60000 });
    if (this.show) standee.root.add(...(this.effects = new EffectMesh(this.show.layout, this.show.map, this.player, material.uniforms)).meshes);
    this.stand = { stage, standee, x, z };
    this.follow(); this.draw();
    return this.stand.standee;
  }
  /** 換站位，公尺。 */
  move(x: number, z?: number) { if (this.stand) { this.stand.x = x; this.stand.z = z ?? this.stand.z; this.draw(); } }
  /** 下場，之後還可以再 `join()`。 */
  leave() { this.effects?.dispose(); this.effects = null; this.named = new Map(); if (this.stand) { this.stand.stage.dismiss(this.stand.standee); this.stand = null; } }

  /** 回到待機的第 0 秒，海水也從頭算；階段不變，換到一半的外觀直接換完。之後給同樣的時間會得到同樣的畫面。 */
  reset() {
    const to = this.evolving?.to ?? this.change?.to;
    this.player.reset(); this.time = 0; this.named = new Map();
    if (to !== undefined) this.form(to);
  }
  play(id: string, options?: BossPlay) {
    this.player.play(id, options);
    // 換階演到一半被打斷：剩下的外觀很快換完，不會停在半途。
    if (this.evolving) { const { to } = this.evolving; this.evolving = null; this.form(to, 240); }
  }
  /**
   * 換階的演出：播 `evolve-2`～`evolve-4`，外觀在動作寫的 `morph` 那段時間換到第幾階（0～3，和 `form()` 相同）。
   * 天色不會跟著換，收到 `launch` 時另外呼叫 `stage.phase()`。
   * 有別種站法的首領，可以用 action 指定那個站法自己的換階動作（例如趴著換階）。
   */
  evolve(to: number, options?: BossPlay, action = `evolve-${to + 1}`) {
    if (!this.layout.grades[to]) throw Error(`沒有第 ${to} 階，要在 0～${this.layout.grades.length - 1}`);
    this.play(action, options);
    // 前一次還沒換完就再換，從現在的樣子接著換。
    this.change = null;
    this.evolving = { action, from: [...this.forms], to };
  }
  /** 往前推進幾毫秒並更新畫面。倍速就乘上倍數，停頓就不要呼叫。 */
  advance(ms: number) {
    this.player.advance(ms);
    this.time += ms / 1000;
    for (const [id, state] of this.loose) if ('fell' in state) state.fell += ms; else if ((state.grew += ms) >= regrow) this.loose.delete(id);
    if (this.evolving) {
      const { action, from, to } = this.evolving, [at, span] = this.player.motions.get(action)!.spec.morph ?? [0, 0], over = this.player.action !== action;
      const k = over ? 1 : smooth(at, at + span, this.player.progress);
      from.forEach((share, i) => { this.forms[i] = mix(share, i === to ? 1 : 0, k); });
      if (over) this.evolving = null;
    }
    if (this.change) {
      const { from, to, ms: span } = this.change, k = smooth(0, span, this.change.past += ms);
      from.forEach((share, i) => { this.forms[i] = mix(share, i === to ? 1 : 0, k); });
      if (k >= 1) this.change = null;
    }
    if (this.turning) {
      const { from, to, ms: span } = this.turning, k = Math.min(1, (this.turning.past += ms) / span);
      this.moon = mix(from, to, smooth(0, 1, k));
      if (k >= 1) this.turning = null;
    }
    if (this.stand) this.follow();
    this.draw();
  }
  /** 天象換了：1 是月蝕、0 是日蝕。輪到的記號亮起來，另一邊暗下去。沒寫時間就立刻換。 */
  sky(moon: number, ms = 0) {
    if (ms > 0) { if ((this.turning?.to ?? this.moon) !== moon) this.turning = { from: this.moon, to: moon, ms, past: 0 }; return; }
    this.turning = null; this.moon = moon;
    this.draw();
  }
  /** 換到第幾階的外觀（0～3）。沒寫時間就立刻換。只換外觀，換階的演出是另一個動作。 */
  form(to: number, ms = 0) {
    if (!this.layout.grades[to]) throw Error(`沒有第 ${to} 階，要在 0～${this.layout.grades.length - 1}`);
    // 換階演到一半也以這次為準，不然兩邊會搶著改外觀。
    this.evolving = null;
    if (ms > 0) { this.change = { from: [...this.forms], to, ms, past: 0 }; return; }
    this.change = null;
    this.forms.forEach((_, i) => { this.forms[i] = i === to ? 1 : 0; });
    this.draw();
  }
  /** 哪幾片零件被打掉了。新列進來的掉下去，不在裡面的長回來。now 是不演過程，直接擺好。 */
  plates(off: ReadonlySet<string>, now = false) {
    let turn = 0;
    for (const id of this.def.rig.plates ?? []) {
      const state = this.loose.get(id), fallen = !!state && 'fell' in state;
      if (off.has(id)) { if (!fallen) this.loose.set(id, { fell: now ? gone : 0 }); else if (now) this.loose.set(id, { fell: gone }); }
      // 一片接一片長，不是同時冒出來。
      else if (now) this.loose.delete(id);
      else if (fallen) this.loose.set(id, { grew: -90 * turn++ });
    }
    if (now) this.draw();
  }
  /**
   * 待機時每一階最寬、最高畫到哪裡，以 `height` 為 1：腳底中線往左、往右、腳底往上。平靜的樣子算在第一階，光暈和水不算。
   * 不含 `stature`。要把整隻放進一個框時用。
   */
  reaches(): readonly { readonly left: number; readonly right: number; readonly up: number }[] {
    if (this.reached) return this.reached;
    const { middle, ground, tall } = this.skeleton.rig, player = new BossPlayer(this.skeleton, { idle: this.def.actions.idle! }), all = this.forms.map(() => ({ left: 0, right: 0, up: 0 }));
    const grow = (form: number, x: number, y: number) => { const one = all[form]!, size = (this.def.sizes?.[form] ?? 1) / tall; one.left = Math.max(one.left, (middle - x) * size); one.right = Math.max(one.right, (x - middle) * size); one.up = Math.max(one.up, (ground - y) * size); };
    for (let n = 0; n < 4; n++, player.advance(player.length / 4)) {
      const posture = player.posture(), lift = posture.value('lift');
      for (const form of all.keys()) for (const skin of this.skins) {
        if (skin.art.kind) continue;
        const spots = new Float32Array(skin.count * 3), cover = new Float32Array(skin.count);
        skin.place({ posture, forms: all.map((_, i) => i === form ? 1 : 0), time: 0, stir: 0 }, spots, cover, 0);
        for (let i = 0; i < skin.count; i++) if (cover[i]! > .05) grow(form, spots[i * 3]!, spots[i * 3 + 1]! - lift);
      }
    }
    const calm = this.show?.layout.calm?.rect;
    if (calm) for (const x of [calm[0], calm[0] + calm[2]]) grow(0, x, calm[1]);
    return this.reached = all;
  }
  private reached: ReturnType<Boss['reaches']> | null = null;
  /** 每一階的名字和顏色。 */
  get grades() { return this.layout.grades; }
  /** 特效用的點現在在場景的哪裡，公尺。有哪些點寫在骨架的 `marks`；取了名字的特效（例如飛出來的核心）出現時也查得到。 */
  where(mark: string): Vector3 {
    const posture = this.player.posture(), effect = this.named.get(mark), [x, y] = effect ? [effect.x, effect.y] : posture.mark(mark), { middle, ground } = this.skeleton.rig, { x: ox, z } = this.stand ?? { x: 0, z: 0 };
    const scale = this.scale * this.size;
    return new Vector3(ox + (x - middle) * scale, (ground - y + (effect ? 0 : posture.value('lift'))) * scale - this.sink, z);
  }

  /** 整隻（連特效）往下挪幾公尺。飛著的首領在矮畫面用，頭才不會被血條蓋住。 */
  sink = 0;
  /** 身上的光另外再亮多少，疊在動作上。回血時由外面給。 */
  bloom = 0;

  draw() {
    const posture = this.player.posture(), { grades } = this.layout, loose = new Map<string, Loose>([...this.loose].map(([id, state]) => [id, 'fell' in state ? { fell: state.fell / 1000, grown: 1 } : { fell: null, grown: Math.max(0, state.grew / regrow) }])), scene = { posture, forms: this.forms, time: this.time, stir: mix(.35, 1, this.player.sway), loose }, blend = (pick: (i: number) => number) => this.forms.reduce((sum, share, i) => sum + share * pick(i), 0);
    let at = 0;
    for (const skin of this.skins) { skin.place(scene, this.spots.array as Float32Array, this.cover.array as Float32Array, at); at += skin.count; }
    this.spots.needsUpdate = this.cover.needsUpdate = true;
    this.look.grade.value.set(blend(i => grades[i]!.grade[0]), blend(i => grades[i]!.grade[1]), blend(i => grades[i]!.grade[2]));
    const flare = posture.value('glow') + this.bloom;
    this.look.shine.value.set(Math.max(0, blend(i => grades[i]!.glow[0]) + flare * .45), Math.max(0, blend(i => grades[i]!.glow[1]) + flare * .9));
    const signs = blend(i => grades[i]!.sign?.[0] ?? 1), rest = blend(i => grades[i]!.sign?.[1] ?? 1), alive = Math.max(0, 1 + Math.min(0, posture.value('glow'))), more = Math.max(0, flare) * .5;
    // 換過去的那一刻，剛輪到的那一邊閃一下。
    const spark = this.turning ? Math.sin(Math.PI * Math.min(1, this.turning.past / this.turning.ms)) * .9 : 0, waxing = this.turning ? this.turning.to > this.turning.from : false;
    this.look.sky.value.set((mix(signs, rest, this.moon) + (waxing ? 0 : spark) + more * (1 - this.moon)) * alive, (mix(rest, signs, this.moon) + (waxing ? spark : 0) + more * this.moon) * alive, (1 + more) * alive);
    this.grown = blend(i => this.build(i));
    this.size = this.grown * this.shrink;
    this.enlarge();
    if (this.tints) { const tint = this.mesh.material[0]!.uniforms.tint!.value as Color; tint.setRGB(blend(i => this.tints![i]!.r), blend(i => this.tints![i]!.g), blend(i => this.tints![i]!.b)); }
    this.calm?.draw(posture);
    for (const material of this.mesh.material.slice(1)) material.visible = this.shading;
    if (!this.stand) return;
    const { stage, standee, x, z } = this.stand, { middle, ground } = this.skeleton.rig, white = posture.value('flare');
    standee.place(x, z, posture.value('lift') * this.scale * this.size - this.sink);
    // 只有用到時才碰立牌的染色，外面拿它閃受擊的白光時不會被蓋掉。
    if (white > 0 || this.lit) { standee.glow(white * (stage.calm ? .3 : 1), this.def.shine?.warm || this.def.shine?.rose || this.def.shine?.berry || this.def.shine?.lamp ? '#fff3dc' : '#e2f8ff'); this.lit = white > 0; }
    if (this.effects) this.named = this.effects.draw(this.player, this.time, scene.stir, { x, y: standee.root.children[1]!.position.y, z, tall: standee.height, scale: this.scale * this.size, middle, ground }, { calm: stage.calm, low: stage.level === 'low', moon: this.moon >= .5 });
  }
  dispose() { this.leave(); this.calm?.dispose(); this.mesh.geometry.dispose(); for (const material of this.mesh.material) material.dispose(); this.root.removeFromParent(); }

  private build(form: number) { return (this.def.sizes?.[form] ?? 1) * (this.stature[form] ?? 1); }
  private follow() { const { calm, level } = this.stand!.stage; this.player.sway = calm ? .35 : 1; this.shading = level !== 'low'; }
  private resize(height: number) {
    const { tall, middle, ground } = this.skeleton.rig;
    this.scale = height / tall;
    this.mesh.position.set(-middle, -ground, 0);
    this.calm?.mesh.position.copy(this.mesh.position);
    this.enlarge();
  }
  private enlarge() { const scale = this.scale * this.size; this.root.scale.set(scale * (1 + .035 * this.flat), -scale * (1 - .06 * this.flat), scale); }
}

/** 零件多久長回來；掉下去多久之後一定已經散掉，毫秒。 */
const regrow = 420, gone = 60_000;

/** 日月記號在著色器裡的編號：0 不是記號，1 日、2 月、3 核心，4、5 是日、月那邊的眼睛（再暗也看得到）。 */
const signed = ({ sign, id }: Skin['art'], eyes: readonly string[]) => !sign ? 0 : sign === 'core' ? 3 : (sign === 'sun' ? 1 : 2) + (eyes.some(eye => id.startsWith(eye)) ? 3 : 0);

const vertexShader = `
  attribute float cover, kind, sign; uniform vec2 shift; varying vec2 vUv; varying float vCover, vKind, vSign;
  void main() { vUv = uv; vCover = cover; vKind = kind; vSign = sign; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy + shift, 0., 1.); }`;
// 階段的調色在螢幕色彩下算，和定稿圖的做法相同；輸出線性、乘過透明度的顏色，交給舞台的角色畫布。
const paint = `
  uniform sampler2D map; uniform vec3 grade, tint; uniform vec2 shine; varying vec2 vUv; varying float vCover, vKind, vSign;
  #ifdef SIGNS
  uniform vec3 sky, tints[3];
  #endif
  void main() {
    vec4 t = texture2D(map, vUv, -.6); float a = t.a * vCover;
    if (a < .002) discard;
    #ifdef SIGNS
    // 日月記號：power 是亮多少，-1 不是記號
    float side = vSign > 3.5 ? vSign - 3. : vSign, power = side < .5 ? -1. : side < 1.5 ? sky.x : side < 2.5 ? sky.y : sky.z;
    if (vSign > 3.5) power = max(power, .4);
    if (vKind > .5 && vKind < 1.5) { gl_FragColor = vec4((side < 1.5 ? tints[0] : side < 2.5 ? tints[1] : tints[2]) * min(.95, a * a * .5 + a * .5) * shine.y * power, 0.); return; }
    #endif
    if (vKind > .5 && vKind < 1.5) { gl_FragColor = vec4(tint * min(.9, a * a * .5 + a * .5) * shine.y, 0.); return; }
    vec3 c = t.rgb;
    if (vKind < .5) {
      c = pow(c, vec3(1. / 2.2));
      #ifdef SIGNS
      float blue = 0.;
      #elif defined(WARM)
      // 黃到橘才算光：紅色的屋頂、偏綠的青苔、淺色的爪子都要排除。
      float blue = clamp((c.r - c.b - .36) / .24, 0., 1.) * clamp((c.g / max(c.r, .01) - .44) / .12, 0., 1.) * clamp((c.r - c.g + .01) / .05, 0., 1.);
      #elif defined(ICE)
      // 冰只有最亮的面和眼睛才算光，暗一階的冰是實體，整塊才不會糊成一片。
      float blue = clamp((min(c.g, c.b) - c.r - .4) / .28, 0., 1.) * clamp((c.g - .7) / .2, 0., 1.);
      #elif defined(ROSE)
      // 桃紅的寶石和刻紋才算光：金甲的藍不夠多，藍琉璃的紅不夠多。
      float blue = clamp((c.r - .72) / .16, 0., 1.) * clamp((c.b - c.g * .62 - .2) / .16, 0., 1.) * clamp((c.b - .38) / .14, 0., 1.);
      #elif defined(BERRY)
      // 甲殼本身就是莓紅色，只有最亮的桃紅才算光：眼睛、魔眼、寶石和露珠。
      float blue = clamp((c.r - .87) / .08, 0., 1.) * clamp((c.b - .6) / .12, 0., 1.) * clamp((min(c.r, c.b + .12) - c.g - .16) / .16, 0., 1.);
      #elif defined(LAMP)
      // 標成光源的零件，除了描邊整片都是光。
      float blue = vKind < -.5 ? clamp((max(c.r, c.g) - .45) / .3, 0., 1.) : 0.;
      #else
      float blue = clamp((min(c.g, c.b) - c.r - .098) / .275, 0., 1.);
      #endif
      float l = dot(c, vec3(.3, .59, .11));
      vec3 m = (l + (c - l) * grade.y) * grade.x;
      float dim = grade.z * (1. - l);
      m.r = mix(m.r, m.r * .72 + .055, dim); m.b = mix(m.b, m.b * 1.05 + .102, dim);
      #if defined(ROSE) || defined(BERRY)
      vec3 lit = c * min(1., shine.x) + (1. - c) * max(0., shine.x - 1.) * vec3(1.5, .7, 1.1);
      #elif defined(LAMP)
      vec3 lit = c * min(1., shine.x) + (1. - c) * max(0., shine.x - 1.) * 1.6 * tint;
      #else
      vec3 lit = c * min(1., shine.x) + (1. - c) * max(0., shine.x - 1.) * 1.6;
      #endif
      c = pow(clamp(mix(m, lit, blue), 0., 1.), vec3(2.2));
    }
    #ifdef SIGNS
    if (power >= 0.) { vec3 on = pow(c, vec3(1. / 2.2)), dull = dot(on, vec3(.3, .59, .11)) * vec3(.6, .62, .74); on = mix(dull, on + (1. - on) * min(.75, max(0., power - 1.)) , min(1., power)); c = pow(on, vec3(2.2)); }
    #endif
    gl_FragColor = vec4(c * a, a);
  }`;
const shade = `
  uniform sampler2D map; uniform float power; varying vec2 vUv; varying float vCover, vKind;
  void main() { float a = texture2D(map, vUv, 2.).a * vCover * power; gl_FragColor = vec4(vec3(.075, .02, .10) * a, a); }`;
