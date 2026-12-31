import type { Stage } from '../../stage/stage';
import type { Standee } from '../../stage/standee';
import type { Effects, Ribbon, RibbonLook } from '../../stage/effects/effects';
import type { SwordArt } from '../../puppet/types';
import { actions } from '../../puppet/actions';
import { type Beat, type Blow, choreograph, hitOf, windup } from './choreo';
import type { Body } from './flat';
import type { Perch, Station } from './spots';

/** 打中的那一刻：在哪裡、往哪個方向揮。 */
export interface Contact { readonly x: number; readonly y: number; readonly z: number; readonly angle: number }
export interface Orders {
  /** 每一刀打中時呼叫，n 是第幾刀。姿勢已經到位，還沒畫出來。 */
  struck(n: number, contact: Contact): void;
  /** 這一刀的劍光要多大。 */
  look(n: number): readonly RibbonLook[];
}
interface Leg { readonly from: number; readonly to: number; readonly x: number; readonly z: number; readonly lift: number; readonly hop: number }
interface Plan { readonly beats: Beat[]; readonly orders: Orders | null; next: number; done: number; time: number; legs: Leg[] }

/** 每次最多往前算幾毫秒。劍光照這個間隔取樣，畫面再慢，路徑也一樣圓。 */
const grain = 6;
/** 血條下緣在畫面多高。 */
const bar = .16;
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * 場上的一個人。揮劍到命中照規則時間走，命中那一格一定對得上；收招、跳回來、待機照畫面時間走。
 * 所以規則時間停住時，揮到一半的劍也停住，已經打完的人照樣能跑回原位。
 */
export class Fighter {
  readonly standee: Standee;
  x = 0; z = 0; lift = 0;
  home: Station;
  perch: Perch;
  /** 首領站的 x。 */
  foe = 0;
  /** 畫面比較方時，站位離首領近，往前多衝幾公尺，才看得到衝上去。 */
  extra = 0;
  down = false;
  /** 待機時跳過沒算的時間，下一格一起補。 */
  private owed = 0;
  /** 不是玩家操作的人。劍光小，路徑取樣可以疏一半。 */
  mate = false;
  /** 剛打中或剛換動作，這一格一定要畫。 */
  private fresh = true;
  private plan: Plan | null = null;
  /** 跑回原位：從哪裡、花多久。 */
  private back: { readonly x: number; readonly z: number; readonly lift: number; wait: number; past: number; readonly walk: boolean } | null = null;
  private ribbons: Ribbon[] = [];

  constructor(private readonly stage: Stage, private readonly effects: Effects, readonly body: Body, readonly sword: SwordArt, home: Station, perch: Perch) {
    this.home = home; this.perch = perch;
    this.standee = stage.stand(body.standing(home.tall));
    // 鏡位還沒確定，先隨便站，等 `settle()`。
    this.put();
  }
  /** 衝上去之後站在哪裡。 */
  get front() { return this.foe + this.perch.x + this.extra; }
  /** 直接站到自己的位置。 */
  settle() { this.x = this.stage.across(this.home.across, this.home.z); this.z = this.home.z; this.lift = 0; this.back = null; this.put(); }
  /** 正在照規則時間揮劍。 */
  get busy() { return this.plan !== null; }
  get acting() { return this.plan !== null || this.back !== null; }
  /** 頭頂在哪裡。 */
  get head(): readonly [x: number, y: number, z: number] { return [this.x, this.lift + this.home.tall * 1.02, this.z]; }
  get chest(): readonly [x: number, y: number, z: number] { return [this.x + .1, this.lift + this.home.tall * .52, this.z]; }

  /** 站在自己位子上時胸口的位置；人是不是離開了那裡。 */
  get post(): readonly [x: number, y: number, z: number] { return [this.stage.across(this.home.across, this.home.z) + .1, this.home.tall * .52, this.home.z]; }
  get far() { return Math.abs(this.x - this.post[0] + .1) > .5; }

  /** 換站位，自己跑過去。 */
  move(home: Station, perch: Perch) {
    if (home === this.home) return;
    this.home = home; this.perch = perch;
    // 倒下的人不會跑，直接換過去，不擋在新的主角腳下。
    if (this.down) this.settle();
    // 正在首領面前打，打完跳回來時自然回到新的位置。
    else if (this.plan?.orders) return;
    else if (this.back) { if (this.back.wait <= 0) this.back = { x: this.x, z: this.z, lift: this.lift, wait: 0, past: this.back.walk ? 120 : 100, walk: this.back.walk }; }
    // 架劍或原地揮劍到一半：動作照做，人先讓開。
    else if (this.plan) this.back = { x: this.x, z: this.z, lift: this.lift, wait: 0, past: 120, walk: true };
    else this.run();
  }
  private run() {
    this.body.play('dash', { ms: 300 });
    this.back = { x: this.x, z: this.z, lift: this.lift, wait: 0, past: 0, walk: true };
  }
  /** 沒有站在自己的位置上。 */
  private get astray() { return Math.abs(this.x - this.stage.across(this.home.across, this.home.z)) > .06 || Math.abs(this.z - this.home.z) > .06; }

  /** 照每一刀的命中時刻衝上去打。now 是規則時間。 */
  attack(now: number, blows: readonly Blow[], orders: Orders) {
    if (this.down || !blows.length) return;
    this.finish();
    const { z, lift } = this.perch, to = this.front, away = Math.hypot(this.x - to, this.lift - lift) > .4, beats = choreograph(now, blows, away), legs: Leg[] = [];
    // 跳得再高，頭也不躲進血條後面。跳劈的動作自己就會離地，這裡只再加高一點。
    const [, ground] = this.stage.screen(to, 0, z), [, meter] = this.stage.screen(to, 1, z), room = Math.max(.15, (ground - bar) / (ground - meter) - this.home.tall * 1.36 - lift);
    for (const beat of beats) {
      if (beat.rush) legs.push({ from: beat.from, to: beat.to + 22, x: to, z, lift, hop: 0 });
      else if (beat.hop) legs.push({ from: beat.from, to: beat.to, x: to + .35, z, lift, hop: Math.min(beat.hop, room) });
      // 每一刀往前踏一點，連打時不會像釘在原地
      else if (beat.blow) legs.push({ from: beat.from, to: beat.to, x: to + (beat.blow % 2 ? .3 : 0), z, lift, hop: 0 });
    }
    if (away && !beats[0]!.rush) { this.x = to; this.z = z; this.lift = lift; }
    this.back = null;
    this.plan = { beats, orders, next: 0, done: 0, time: now, legs };
  }
  /** 在第 at 毫秒剛好架住。 */
  guard(now: number, at: number) {
    const block = hitOf('guard');
    this.queue(now, at, block, { play: 'guard', clock: done => block * done });
  }
  /** 站在原地揮一刀，第 at 毫秒揮到底。反擊和合力攻擊用。 */
  sweep(now: number, at: number) {
    this.queue(now, at, 170, { play: 'slash', clock: windup('slash', 102) });
  }
  /** 排在已經排好的原地動作後面，每一個都演得到。前一個還沒做完就等它，再趕上第 at 毫秒。 */
  private queue(now: number, at: number, long: number, act: Pick<Beat, 'play' | 'clock'>) {
    if (this.down) return;
    this.fresh = true;
    if (this.plan?.orders) this.finish();
    const before = this.plan?.beats ?? [], from = Math.min(at, Math.max(now, before.at(-1)?.to ?? now, at - long)), beat: Beat = { ...act, from, to: at };
    if (this.plan) this.plan.beats.push(beat);
    else this.plan = { beats: [beat], orders: null, next: 0, done: 0, time: now, legs: [] };
  }
  hurt(dead: boolean) {
    this.finish();
    if (this.down) return;
    this.down = dead; this.fresh = true;
    this.body.play(dead ? 'fall' : 'hurt');
    this.shoved = 1;
  }
  /** 站起來、回到原位待機。 */
  rise() { if (this.down) { this.down = false; this.body.play('idle'); } }
  /** 歡呼，一直維持到離開。跳過最後一擊時可能還在首領面前，直接回到自己的位置，不然跑回去之後會變回待機。 */
  cheer() { this.finish(); if (this.down) return; if (this.back) this.settle(); this.body.play('win'); }
  /** 在原地做一個動作。 */
  pose(id: string, ms?: number) { if (!this.down && !this.busy) this.body.play(id, { ms }); }
  /** 最後一刀打完後多久開始跳回去。 */
  retreat(wait: number) { if (Math.abs(this.x - this.stage.across(this.home.across, this.home.z)) > .05 || this.lift > 0) this.back = { x: this.x, z: this.z, lift: this.lift, wait, past: 0, walk: false }; }
  /** 揮到一半的劍光先收掉，人照樣揮完。 */
  bare() { this.ribbons = []; }
  /** 不等了，照規則已經輪到下一件事。 */
  finish() { this.plan = null; this.close(); }

  /** rule 是現在的規則時間，ms 是過了多少畫面時間。rest 是這一格可以休息：待機時完全不動；出招時位置照走，姿勢晚一格才換，打中的那一格除外。 */
  update(rule: number, ms: number, rest = false) {
    // 打完還在首領面前就要架劍或反擊：一邊跳回去一邊做，不會留在那裡。
    // 做完動作才發現站位換過了：跑回去。
    if (!this.plan && !this.back && !this.down && this.body.player.action === 'idle' && this.astray) this.run();
    if (this.away && (this.away.past += ms) >= this.away.ms) this.away = null;
    const { plan } = this, idle = !plan || !plan.orders && !plan.next && !plan.done && plan.beats[0]!.from > rule;
    if (plan && !idle) { this.follow(plan, rule); if (this.back && !plan.orders) this.leave(this.back, ms); }
    else {
      if (plan) plan.time = rule;
      if (rest && !this.back && !this.shoved && this.body.player.action === 'idle') { this.owed += ms; this.standee.still = true; this.put(); return; }
      this.body.player.advance(ms + this.owed);
      if (this.back) this.leave(this.back, ms);
    }
    if (this.shoved > 0) this.shoved = Math.max(0, this.shoved - ms / 620);
    this.owed = 0;
    this.standee.still = rest && !this.fresh;
    this.fresh = false;
    if (!this.standee.still) { this.body.follow(this.stage); this.body.draw(); }
    this.put();
    for (const ribbon of this.ribbons) ribbon.draw(this.effects.now, false);
  }

  private follow(plan: Plan, rule: number) {
    const { player } = this.body;
    for (;;) {
      const beat = plan.beats[plan.next];
      if (!beat) { this.plan = null; return; }
      if (plan.time < beat.from) { const to = Math.min(rule, beat.from); player.advance(to - plan.time); plan.time = to; if (to < beat.from) return; }
      if (plan.done === 0 && beat.play) { this.body.play(beat.play, { on: this.rest }); if (beat.blow !== undefined && plan.orders) this.ribbons = plan.orders.look(beat.blow).map(look => this.effects.ribbon(look, this.z + .05)); }
      // done 從 1 起算，0 代表這一段還沒開始
      let past = plan.done ? plan.done - 1 : 0, clock = beat.clock(past);
      if (!plan.done) plan.done = 1;
      const span = beat.to - beat.from, until = span <= 0 ? 1 : Math.min(1, (rule - beat.from) / span), each = span <= 0 ? .04 : grain * (this.mate ? 2 : 1) / span;
      while (past < until) {
        past = Math.min(until, past + each);
        const next = beat.clock(past);
        player.advance(next - clock); clock = next;
        plan.time = beat.from + span * past;
        this.walk(plan);
        this.trace();
      }
      plan.done = 1 + past;
      if (past < 1) return;
      plan.next++; plan.done = 0;
      if (beat.blow !== undefined && plan.orders) this.land(beat.blow, plan.orders);
      if (rule <= plan.time && plan.next < plan.beats.length) return;
    }
  }

  /** 照時間走到首領面前。 */
  private walk({ legs, time }: Plan) {
    const leg = legs.find(({ from, to }) => time > from && time <= to) ?? null;
    if (!leg) return;
    if (this.leg !== leg) { this.leg = leg; this.start = [this.x, this.z, this.lift]; }
    const t = (time - leg.from) / (leg.to - leg.from), k = leg.hop ? smooth(Math.min(1, t * 1.25)) : 1 - (1 - t) ** 2, [x, z, lift] = this.start;
    this.x = x + (leg.x - x) * k; this.z = z + (leg.z - z) * k;
    // 跳得快、落得更快，劍和人一起砸下去
    const arc = t < .55 ? 1 - (1 - t / .55) ** 2 : 1 - ((t - .55) / .45) ** 2.4;
    this.lift = lift + (leg.lift - lift) * k + leg.hop * arc;
  }
  /** 動作播完、又沒有要跑回去：回到待機。 */
  private readonly rest = (moment: string) => { if (moment === 'end' && !this.plan && !this.back && !this.down) this.body.play('idle'); };
  private leg: Leg | null = null;
  private start: readonly [number, number, number] = [0, 0, 0];

  private trace() {
    if (!this.ribbons.length || !this.body.player.swinging) return;
    this.sample(0);
  }
  private sample(ago: number) {
    const edge = this.body.edge(ago);
    if (edge) for (const ribbon of this.ribbons) ribbon.push([this.x + edge.from[0], this.lift + edge.from[1]], [this.x + edge.tip[0], this.lift + edge.tip[1]]);
  }

  /** 命中：劍光馬上掃完整刀，停頓時劍還停在打中的地方。 */
  private land(n: number, orders: Orders) {
    this.fresh = true;
    const edge = this.body.edge()!, before = this.body.edge(5) ?? edge, angle = Math.atan2(edge.tip[1] - before.tip[1], edge.tip[0] - before.tip[0]);
    const action = actions.get(this.body.player.action)!, hit = hitOf(action.id);
    for (let ms = 6; ms <= 260 && action.swinging(action.clock((hit + ms) / 1000)); ms += this.mate ? 14 : 8) this.sample(-ms);
    this.close();
    const k = .82, x = this.x + edge.from[0] + (edge.tip[0] - edge.from[0]) * k, y = this.lift + edge.from[1] + (edge.tip[1] - edge.from[1]) * k;
    orders.struck(n, { x, y: Math.max(.35, y), z: this.z, angle });
  }
  private close() { for (const ribbon of this.ribbons) ribbon.draw(this.effects.now, true); this.ribbons = []; }

  private leave(back: NonNullable<Fighter['back']>, ms: number) {
    if (back.wait > 0) { back.wait -= ms; if (back.wait > 0) return; if (!this.down && !this.plan?.next && !this.plan?.done) this.body.play('back'); ms = -back.wait; back.wait = 0; }
    back.past += ms;
    const to = this.stage.across(this.home.across, this.home.z), [from, until] = back.walk ? [120, 300] : [100, 345], t = Math.min(1, Math.max(0, (back.past - from) / (until - from)));
    this.x = back.x + (to - back.x) * t; this.z = back.z + (this.home.z - back.z) * t; this.lift = back.lift * (1 - t) + (back.lift ? .5 * Math.sin(Math.PI * t) : 0);
    if (t >= 1) { this.back = null; this.lift = 0; if (back.walk && this.body.player.action === 'dash') this.body.play('idle'); }
  }
  /** 首領被打下來時讓開：人先往後跳到 to 的左邊，ms 毫秒後再貼回去。只挪畫面上的位置，出招的時間和打中的地方不變。 */
  dodge(to: number, ms: number) { this.away = { to, ms, past: 0 }; }
  private away: { readonly to: number; readonly ms: number; past: number } | null = null;
  private get aside() { const { away } = this; return !away || this.x <= away.to ? 0 : (this.x - away.to) * smooth(Math.min(1, away.past / 110)) * (1 - smooth(Math.max(0, (away.past - away.ms + 150) / 150))); }
  /** 被打退：先往後滑，再自己站回來。1 是剛被打中。 */
  private shoved = 0;
  private put() { const t = 1 - this.shoved, off = this.shoved > 0 ? .75 * Math.min(1, t * 7) * (1 - smooth(Math.max(0, (t - .3) / .7))) : 0; this.standee.place(this.x - off - this.aside, this.z, this.lift); }
}
