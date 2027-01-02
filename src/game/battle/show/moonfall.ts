// 場上的月亮怎麼演：誰打裂了、誰打碎了、沒破時砸到隊伍身上。月亮本身由戰場畫（`stage.moon`），這裡管時機、頭像、碎片、聲音和字。
import type { BossId } from '../../../hunt/roster';
import type { Hero } from '../../../hunt/heroes';
import type { MoonRule } from '../../bosses/battle';
import type { BattleState } from '../../core';
import type { MoonHit } from '../../core/show';
import type { Effects } from '../../stage/effects/effects';
import type { Stage } from '../../stage/stage';
import { html } from '../../ui/dom';
import { face, tint } from '../faces';
import type { Fighter } from './fighter';
import type { Foe } from './foe';
import type { Words } from './words';

/** 打中之後隔多久月亮才裂、才碎（自己的連數先看得到），毫秒。 */
const late = { crack: 150, break: 230 } as const;
/** 破月時別的字讓開多久；「月亮裂了」留多久。 */
const parting = 500, told = 950;
/** 碎掉之後頭像還留多久，和 battle.css 的 moon-fly 一致。 */
const flying = 900;
/** 「破月！」寫多久，這段時間別的字都讓開。 */
const shouting = 1300;
/** 頭像外框多寬，像素。 */
const ring = 4;
/** 月亮比牌的傷害早多久落地；在天上往下掉多久。 */
export const lead = 240, falling = 490;

export interface MoonHost {
  readonly rule: MoonRule; readonly boss: BossId; readonly crew: readonly Hero[];
  readonly stage: Stage; readonly effects: Effects; readonly words: Words; readonly foe: Foe; readonly fighters: readonly Fighter[];
  me(): number;
  /** 特效用的代表色。 */
  color(seat: number): string;
  /** 別人的字和刀光讓開幾毫秒。 */
  aside(ms: number): void;
  noise(what: 'crack' | 'shatter' | 'crash', mine: boolean): void;
}

export class Moonfall {
  /** 嵌在月亮上的頭像。 */
  readonly el = html(`<div class="moon-faces"></div>`);
  private readonly faces = new Map<number, HTMLElement>();
  private next: { wait: number; readonly run: () => void } | null = null;
  private note = 0;
  /** 沒破、要砸下來的那一次：每一席各扣幾血（剩的血不夠就比較少）、掉到哪裡了。 */
  private fall: { readonly points: readonly number[]; gone: boolean; landed: boolean } | null = null;
  /** 每一席頭上「月亮 −3」的字，牌的傷害寫出來時換掉。 */
  private bruises: (HTMLElement | null)[] = [];

  constructor(private readonly host: MoonHost) {}
  private get moon() { return this.host.stage.moon; }

  /** 開波：月亮回到天上，拼回完整的一顆。 */
  open(now: boolean) { this.clear(); this.moon?.mend(now ? 0 : .8); }
  /** 照戰況直接擺好。gone 是這一波已經砸下來了。 */
  sync({ moonHits, brokenBy, boss }: BattleState, gone: boolean) {
    this.clear(); this.moon?.set(!boss ? 0 : gone ? 3 : brokenBy ? 2 : moonHits.length ? 1 : 0);
    if (boss && !gone && !brokenBy) for (const seat of moonHits) this.pin(seat, false);
  }
  /** 有事情還沒演就收掉，頭像拿掉。月亮停在現在的樣子。 */
  clear() { this.next = this.fall = null; this.note = 0; this.bruises = []; this.el.replaceChildren(); this.faces.clear(); this.host.words.unboard('moon'); this.host.words.keep(null); }
  /** 換階時，砸掉或碎掉的月亮重新升起來。 */
  rise() { this.clear(); this.moon?.mend(.9); }

  /** 有人打中了。 */
  hit({ kind }: MoonHit, seat: number) {
    this.next?.run(); this.reserve();
    this.next = { wait: late[kind], run: () => { this.next = null; if (kind === 'crack') this.crack(seat); else this.shatter(seat); } };
  }
  /** 收招時沒破。points 是每一席被月亮扣的血。 */
  doom(points: readonly number[]) { this.fall = { points, gone: false, landed: false }; }
  /** left 是牌的傷害還有幾毫秒落下。 */
  close(left: number) {
    const { fall } = this;
    if (!fall) return;
    if (!fall.gone && left <= lead + falling) { fall.gone = true; this.fade(); if (!this.host.stage.calm) this.moon?.drop(falling / 820); }
    if (!fall.landed && left <= lead) this.land();
  }
  /** 牌的傷害落下了，月亮一定已經落地。傳回這一席裡月亮扣了幾血，原本的字也收掉。 */
  bruise(seat: number, loss: number) {
    if (!this.fall) return 0;
    if (!this.fall.landed) this.land();
    const part = Math.min(this.fall.points[seat] ?? 0, loss);
    if (loss > part) { this.bruises[seat]?.remove(); this.bruises[seat] = null; }
    return part;
  }
  /** ms 是場上過了幾毫秒（已乘倍速），rate 是現在的倍速，停住時是 0。 */
  step(ms: number, rate: number) {
    if (this.moon) this.moon.rate = rate;
    if (this.next && (this.next.wait -= ms) <= 0) this.next.run();
    if (this.note > 0 && (this.note -= ms) <= 0) this.host.words.unboard('moon');
    this.place();
  }

  // ── 三個時刻 ──
  private crack(seat: number) {
    const { stage, effects, rule, words } = this.host, mine = seat === this.host.me(), at = this.spot(), [light, main] = rule.light;
    this.moon?.crack(.3); this.pin(seat, true); this.beam(seat, at, mine);
    stage.shake(mine ? .9 : .5, .3); if (mine) stage.flash(.12, .1, light);
    effects.add({ shape: 'star', at, life: 260, size: mine ? 1.5 : 1.1, angle: .4, core: '#ffffff', tint: main });
    effects.add({ shape: 'ring', at, life: 380, size: mine ? 2 : 1.4, core: '#ffffff', tint: main });
    this.shards(at, mine ? 12 : 7, 3.4);
    this.host.noise('crack', mine);
    const { x, y, r } = this.view(), el = html(`<div class="moon-word"><b class="ol">${rule.crack.shout}</b></div>`), wide = 96;
    words.settled();
    if (words.board('moon', el, { x: x - wide / 2, y: Math.max(y + r, this.seat().low) + 3, from: [0, words.ceiling], reach: 130 })) this.note = told;
  }
  private shatter(seat: number) {
    const { stage, effects, rule, words, foe } = this.host, mine = seat === this.host.me(), at = this.spot(), [light, main] = rule.light;
    this.moon?.shatter(.8); this.pin(seat, true); this.beam(seat, at, mine);
    const old = [...this.faces.values()], { x, y, low, size } = this.seat(); this.faces.clear();
    this.note = 0; words.unboard('moon'); this.host.aside(parting);
    const { aside, box } = words.part(rule.shatter.shout, x, low + 5, size + 2 * ring), half = size / 2 + ring;
    // 頭像先停一下讓人看清楚，再跟著碎片飛開；字寫在月亮的位置時，一左一右讓到字的兩邊
    const paths = old.map(el => {
      const from = parseFloat(el.style.left) + size / 2;
      const to = aside && (el.dataset.side === '1' ? aside.right : aside.left);
      if (to) { el.style.setProperty('--go', `${(to - from).toFixed(1)}px`); el.style.setProperty('--lift', `${(aside.y - y).toFixed(1)}px`); if (aside.tight) el.style.setProperty('--off', '0px'); }
      el.classList.remove('fresh'); el.classList.add('fly'); setTimeout(() => el.remove(), flying);
      // 和 moon-fly 一致，最後往外飛 46px、往上 18px。頭像起點也要留空。
      const end = (to ?? from) + (aside?.tight ? 0 : Number(el.dataset.side) * 46), lift = aside?.y ?? y;
      return [Math.min(from, end) - half, Math.min(y, lift - 18) - half,
        Math.max(from, end) + half, Math.max(y, lift) + half] as const;
    });
    words.keep(aside ? box : [box[0], y - half, box[2], box[3]], paths);
    setTimeout(() => { if (!this.faces.size) words.keep(null); }, shouting);
    stage.flash(mine ? .34 : .24, .22, light); stage.shake(mine ? 1.9 : 1.4, .6);
    if (mine) effects.hush(.8, 260, stage.screen(...at), main);
    effects.add({ shape: 'rays', at, life: 420, size: mine ? 5 : 3.8, angle: .2, core: '#ffffff', tint: main });
    effects.add({ shape: 'star', at, life: 380, size: mine ? 3.2 : 2.4, angle: .5, core: '#ffffff', tint: light });
    effects.add({ shape: 'ring', at, life: 560, size: mine ? 6 : 4.6, core: '#ffffff', tint: main });
    this.shards(at, mine ? 26 : 18, 6);
    // 月光的碎片灑滿整個戰場
    if (!stage.calm) for (let i = 0; i < 30; i++) { const u = i * .618034 % 1, x = stage.across(.06 + .9 * u, .5); effects.add({ shape: i % 3 ? 'shard' : 'spark', at: [x, 4.4 + 1.4 * Math.abs(Math.sin(i * 2.3)), .5], life: 900 + 60 * (i % 6), wait: 60 + 34 * (i % 12), size: i % 3 ? .1 + .035 * (i % 4) : .05, ...i % 3 ? { angle: i, spin: (i % 2 ? 1 : -1) * (3 + i % 4) } : { long: 6 }, fly: [.5 - u, -1.6 - .5 * (i % 3)], fall: 3.4, drag: .5, core: '#ffffff', tint: i % 2 ? light : main }); }
    foe.shatter();
    this.host.noise('shatter', mine);
  }
  private land() {
    const { stage, effects, rule, fighters, words, foe, boss } = this.host, { fall } = this, [light, main, deep] = rule.light;
    if (!fall) return;
    fall.landed = true; this.fade(); this.moon?.land(stage.calm);
    const able = fighters.filter(({ down }) => !down), x = able.reduce((sum, fighter) => sum + fighter.chest[0], 0) / Math.max(1, able.length), at = [x, 1.1, .8] as const;
    stage.shake(1.8, .5); stage.flash(.24, .14, light);
    effects.add({ shape: 'star', at, life: 340, size: 3, angle: .3, core: '#ffffff', tint: main });
    effects.under({ shape: 'ring', at: [x, .06, .4], life: 520, size: 6, flat: .22, core: '#ffffff', tint: main });
    for (let i = 0; i < 10; i++) { const s = (i * .618034 % 1) * 2 - 1; effects.under({ shape: 'puff', at: [x + s * 1.6, .2, .3], life: 560 + 40 * (i % 4), size: .4, fly: [s * 5, 1.1], drag: 3.4, core: light, tint: deep }); }
    this.shards(at, 16, 6.5);
    fighters.forEach((fighter, seat) => { const points = fall.points[seat] ?? 0; if (fighter.down || !points) return; fighter.hurt(false); this.bruises[seat] = words.loss(points, fighter.head, { moon: boss, burnt: points }); });
    foe.steady();
    this.host.noise('crash', true);
  }

  // ── 零件 ──
  /** 月亮在畫面的哪裡、半徑，像素。 */
  private view() {
    const { stage } = this.host, { clientWidth: w, clientHeight: h } = this.el.parentElement ?? this.el, moon = this.moon;
    if (!moon) return { x: .55 * w, y: .3 * h, r: 30 };
    const [x, y, z] = moon.spot, [u, v] = stage.screen(x, y, z), [side] = stage.screen(x + moon.size, y, z);
    return { x: u * w, y: v * h, r: Math.abs(side - u) * w };
  }
  /** 特效放在首領那一層深度上、看起來正好疊著月亮的地方。 */
  private spot(): readonly [number, number, number] {
    const { stage, foe: { z } } = this.host, { clientWidth: w, clientHeight: h } = this.el.parentElement ?? this.el, { x, y } = this.view(), [left, low] = stage.screen(0, 0, z), [right] = stage.screen(1, 0, z), [, high] = stage.screen(0, 1, z);
    return [(x / (w || 1) - left) / (right - left), (y / (h || 1) - low) / (high - low), z];
  }
  /** 把打中的人嵌到月亮上：第一個在裂開的左半邊，第二個在右半邊；一個人出戰時在正中間。 */
  private pin(seat: number, fresh: boolean) {
    const hero = this.host.crew[seat];
    if (!hero || this.faces.has(seat)) return;
    const el = html(`<i class="${fresh ? 'fresh' : ''} ${seat === this.host.me() ? 'mine' : ''}" data-side="${this.host.crew.length < 2 ? 0 : this.faces.size ? 1 : -1}" style="--tint:var(--${tint(hero)})">${face(hero)}</i>`);
    this.faces.set(seat, el); this.el.append(el); this.place();
  }
  private fade() { for (const el of this.faces.values()) el.remove(); this.faces.clear(); this.host.words.keep(null); }
  /** 頭像放哪裡：貼著月亮，但不高過橫條和「下一招」的牌子。low 是頭像的下緣，含外框。 */
  private seat() {
    const { x, y, r } = this.view(), size = Math.min(44, Math.max(26, r)), at = Math.max(y, this.host.words.ceiling + ring + size / 2), far = Math.max(r * .55, size / 2 + 2);
    return { x, y: at, size, far, low: at + size / 2 + ring };
  }
  /** 頭像要放的地方先空出來，這一下的數字才不會寫在那裡。 */
  private reserve() { const { x, y, size, far, low } = this.seat(); this.host.words.keep([x - far - size / 2 - ring, y - size / 2 - ring, x + far + size / 2 + ring, low]); }
  private place() {
    if (!this.faces.size) return;
    const { x, y, size, far } = this.seat(); this.reserve();
    for (const el of this.faces.values()) { el.style.width = el.style.height = size.toFixed(1) + 'px'; el.style.left = (x + Number(el.dataset.side) * far - size / 2).toFixed(1) + 'px'; el.style.top = (y - size / 2).toFixed(1) + 'px'; }
  }
  /** 一道光從打中的人身上衝向月亮，看得出是誰。 */
  private beam(seat: number, [x, y, z]: readonly [number, number, number], mine: boolean) {
    const fighter = this.host.fighters[seat];
    if (!fighter) return;
    const [a, b] = fighter.chest;
    for (let i = 0; i < (mine ? 10 : 6); i++) { const life = 150 + 16 * i; this.host.effects.add({ shape: 'spark', at: [a, b + .1 * (i % 3 - 1), z + .1], life, wait: 8 * i, size: mine ? .09 : .065, long: 8, fly: [(x - a) * 1000 / life, (y - b) * 1000 / life], core: '#ffffff', tint: this.host.color(seat) }); }
  }
  private shards([x, y, z]: readonly [number, number, number], n: number, fast: number) {
    const { effects, rule: { light: [light, main] } } = this.host;
    for (let i = 0; i < n; i++) { const a = i * 2.4, far = fast * (.5 + .5 * Math.abs(Math.sin(i * 7.7))); effects.add({ shape: 'shard', at: [x + Math.cos(a) * .3, y + Math.sin(a) * .3, z + .1], life: 560 + 70 * (i % 5), size: .11 + .04 * (i % 3), fly: [Math.cos(a) * far, Math.sin(a) * far + 1.4], fall: 9, drag: 1.2, angle: i, spin: (i % 2 ? 1 : -1) * 7, core: '#ffffff', tint: i % 2 ? light : main }); }
  }
}
