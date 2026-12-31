import type { Vector3 } from 'three';
import { bossIds, loadBoss } from '../../bosses/load';
import type { Boss } from '../../bosses/boss';
import type { ResourceScope } from '../../stage/resources';
import type { Stage } from '../../stage/stage';
import type { Standee } from '../../stage/standee';
import type { BossId } from '../../../hunt/roster';
import { beast, bosses } from '../facts';
import { battleOf, type Pace } from '../../bosses/battle';
import { foeSpot } from './spots';

/** 命中後先停一下看清楚，再加快收招。 */
const linger = 150, recovery = 1.9;
/** 被打中的那一格直接從受擊動作的第幾毫秒開始，反應不用等。 */
const jump = 42;
/** 時間對照表：演出過了幾毫秒，動作要播到第幾毫秒。中間照比例，最後一個之後用 tail 倍速播完。 */
type Marks = readonly (readonly [wall: number, own: number])[];
/** 大場面各在第幾毫秒發生什麼。特效、鏡頭和大字都照這裡排，換一隻首領也不用改。 */
export const beats: Pace = {
  enter: { land: 360, roar: 800, done: 1330, over: 1750 },
  evolve: { burst: 330, done: 1050 },
  /** core 是核心衝出來、calm 是牠平靜下來、fly 是核心開始飛向隊伍、home 是飛到。 */
  defeat: { core: 780, land: 1120, calm: 1700, fly: 2150, home: 2600, over: 3500 },
};
/** 矮畫面時，站在地上的首領最多往下站幾公尺：腳會被手牌的上緣遮到一點，像是站得比較近。 */
const stoop = .6;
/** 剪影的顏色。 */
const shadow = '#120d33';
/** 場上的首領：有動作的用 `Boss`，還沒畫的用舊版的圖，對外一樣。 */
export abstract class Foe {
  /** 受擊的位移和抖動，公尺。 */
  private push = 0;
  private speed = 0;
  private bump = 0;
  private tremble = 0;
  /** 停住幾毫秒：重擊打中時先定格，再開始演受擊。 */
  private still = 0;
  private after: (() => void) | null = null;
  private white = 0;
  private flash = 0;
  private clock = 0;
  /** 整隻變成剪影的程度，0～1。登場時先只看得到輪廓。 */
  dark = 0;
  protected constructor(public x: number, readonly z: number, protected readonly stage: Stage) {}

  /** 三段大場面的時刻：自己有寫的照自己的。 */
  beats = beats;
  /** 天象換成 0 日蝕、1 月蝕，花幾毫秒。 */
  sky(_moon: 0 | 1, _ms: number) { /* 身上沒有跟著天象變的記號 */ }
  /** 登場前先躲在畫面外。 */
  abstract lurk(): void;
  /** 登場：從天上砸下來，站穩後咆哮。時刻照 `beats.enter`。 */
  abstract enter(): void;
  /** 馬上站好待機。登場跳過時用。 */
  abstract rest(): void;
  /** 牌陣被震碎。 */
  abstract shatter(): void;
  /** 被打倒，最後平靜下來。時刻照 `beats.defeat`。 */
  abstract defeat(): void;
  /** 馬上變成平靜的樣子。 */
  abstract calm(): void;
  /** 被打倒的動作裡自己畫了飛出來的核心。沒有的由外面補一顆。 */
  abstract readonly gem: boolean;
  /** 名牌會蓋到頭的首領，鏡頭把牠抬高多少（畫面高度的比例）。 */
  abstract readonly raise: number;
  /** 被打中的反應，馬上開始；打中途再被打就重新來一次。ms 是整個反應多久。 */
  abstract flinch(ms: number): void;
  /** 這一階的招從開始到打中要幾毫秒。 */
  abstract reach(form: number): number;
  /** 出招。 */
  abstract strike(form: number, on: (moment: string) => void): void;
  /** 重擊的定格提早結束，接下來的時間才對得準。 */
  steady() { this.still = 0; }
  /** 直接換成第幾階的樣子。 */
  abstract form(to: number): void;
  /** 演換階，外觀在 `beats.evolve.burst` 換好。 */
  abstract evolve(to: number): void;
  /** 身上該掉的零件，沒列的長回來。now 是不演過程，直接擺好。 */
  plates(_off: ReadonlySet<string>, _now = false) { /* 沒有可以打掉的零件 */ }
  /** 身上的光亮起來，再慢慢退掉。回血時用。 */
  bloom() { /* 沒有會發光的地方 */ }
  /** 地面到血條下緣之間有幾公尺高。飛著的首領照這個決定飛多低。 */
  fit(_room: number, _bar: number) { /* 站在地上的不用動 */ }
  /** 平常用哪個待機動作。 */
  stance(_id: string, _land?: () => void) { /* 只有一種站法 */ }
  /** 身上的一點，公尺。核心離開身體之後，`core` 是飛在外面的那一顆。 */
  abstract where(mark: 'core' | 'face'): readonly [x: number, y: number, z: number];
  protected abstract step(ms: number): void;
  /** bump 是剛被打中時殼往下一縮的程度，0～1。 */
  protected abstract show(shift: number, glow: number, color: string, bump: number): void;

  /** 被打中：power 0～1 是往後退多少，hold 是定格幾毫秒，white 是閃白多亮。after 在定格之後做。 */
  jolt(power: number, hold: number, white: number, after?: () => void) {
    // 直接推到定位再彈回來，打中的那一格就看得到。
    this.push = Math.max(this.push, 0) * .5 + power; this.speed = 0; this.bump = Math.min(1, .35 + power * 1.2); this.tremble = Math.max(this.tremble, power);
    if (hold >= this.still) { this.still = hold; this.after = after ?? this.after; }
    this.white = white * (this.stage.calm ? .3 : 1); this.flash = 1;
  }
  abstract dispose(): void;
  /** real 是畫面真的過了幾毫秒。慢動作時牠動得慢，打中的閃白照樣很快退掉，才看得清楚。 */
  advance(ms: number, real = ms) {
    this.clock += ms;
    let left = ms;
    if (this.still > 0) { const used = Math.min(left, this.still); this.still -= used; left -= used; if (this.still <= 0) { const { after } = this; this.after = null; after?.(); } }
    // 往後退再彈回來。時間切小塊，倍速時才不會彈過頭。
    for (let rest = ms / 1000; rest > 0; rest -= .008) { const d = Math.min(rest, .008); this.speed += (-150 * this.push - 21 * this.speed) * d; this.push += this.speed * d; }
    this.tremble *= Math.exp(-ms / 90); this.bump *= Math.exp(-ms / 75); this.flash = Math.max(0, this.flash - real / 85);
    if (left > 0) this.step(left);
    const shake = this.stage.calm ? 0 : this.tremble * .16 * Math.sin(this.clock * .13);
    const white = this.white * this.flash ** 1.6;
    this.show(this.push + shake, white || this.dark, white ? '#ffffff' : shadow, this.bump);
  }
}

class Beast extends Foe {
  private readonly standee: Standee;
  constructor(private readonly boss: Boss, private readonly id: BossId, stage: Stage, x: number) {
    super(x, foeSpot.z, stage);
    this.standee = boss.join(stage, { x, z: foeSpot.z, height: battleOf(id).tall });
    this.beats = { ...beats, ...battleOf(id).pace };
  }
  /** 正在照時間對照表播的動作：過了幾毫秒、動作時間走到哪裡。 */
  private swing: { readonly id: string; past: number; at: number; readonly marks: Marks; readonly tail: number } | null = null;
  private motion(id: string) { return this.boss.player.motions.get(id); }
  private moment(id: string, name: string, otherwise: number) { return (this.motion(id)!.moments.find(moment => moment.name === name)?.at ?? otherwise) * 1000; }
  /** 照對照表播。 */
  private pace(id: string, marks: Marks, tail: number) { this.swing = { id, past: 0, at: 0, marks: [[0, 0], ...marks], tail }; }

  // 先畫好，揭開畫面的那一格就已經在外面。
  lurk() { if (this.motion('enter')) { this.enter(); this.step(1); } }
  enter() {
    if (!this.motion('enter')) return;
    const { land, roar, done, over } = this.beats.enter, end = this.motion('enter')!.seconds * 1000, down = this.moment('enter', 'land', end / 6000), shout = this.moment('enter', 'launch', end / 1700), after = this.moment('enter', 'recover', end / 1300);
    this.boss.play('enter');
    this.pace('enter', [[land, down], [land + 130, down + 130], [roar, shout], [roar + 200, shout + 160], [done, after], [over, end]], 1);
  }
  rest() { this.swing = null; this.over = false; this.boss.reset(); if (this.idle !== 'idle') { this.boss.play(this.idle); this.boss.advance(300); } }
  /** 現在的站法，也是這時候的待機動作。 */
  private idle = 'idle';
  /** 換階時已經提早離開的站法：戰況還沒說結束之前，不要又換回去。 */
  private spent: string | null = null;
  /** 這個站法自己的版本，沒有就用一般的：站法叫 `fallen` 時，受擊先找 `fallen-hurt`。 */
  private pose(id: string) { const own = `${this.idle}-${id}`; return this.idle !== 'idle' && this.motion(own) ? own : id; }
  /** 正在從一種站法換到另一種。這段是重頭戲，被打只推一下，不打斷。 */
  private get shifting() { return /-(in|out|evolve-\d)$/.test(this.boss.player.action); }
  plates(off: ReadonlySet<string>, now = false) { this.boss.plates(off, now); }
  bloom() { this.lush = 1; }
  private lush = 0;
  private room = Infinity;
  /** 地面到血條下緣，不算「下一招」。 */
  private bar = Infinity;
  /** 已經被打倒了。 */
  private over = false;
  fit(room: number, bar: number) { const first = this.room === Infinity; this.room = room; this.bar = bar; if (first) { this.boss.shrink = this.fitted(); this.boss.sink = this.depth(); } }
  /** 站在地上的首領：眉毛要縮小幾倍才露得出血條下面。 */
  private fitted() { const { brow, tall } = battleOf(this.id); return brow === undefined || this.over ? 1 : Math.min(1, (this.bar + stoop) / (brow * tall * this.boss.grown)); }
  /** 現在的站法要往下挪多少，頭頂才在血條下面。 */
  private depth() { const { brow, tall } = battleOf(this.id); if (brow !== undefined && !this.over) return Math.min(stoop, Math.max(0, brow * tall * this.boss.grown * this.boss.shrink - this.bar)); const crown = battleOf(this.id).crown?.[this.over ? 'calm' : this.idle]; return crown === undefined ? 0 : Math.max(0, crown * battleOf(this.id).tall - this.room); }
  /** land 是過場裡著地的那一刻，例如摔在地上。 */
  stance(id: string, land?: () => void) {
    if (id === this.spent) return;
    this.spent = null;
    if (id === this.idle || !this.motion(id)) return;
    const before = this.idle; this.idle = id;
    // 有過場的馬上演（例如被打下來），正在受擊也直接接過去。
    const way = id === 'idle' ? `${before}-out` : `${id}-in`;
    if (this.motion(way)) { this.swing = null; this.boss.play(way, { ms: this.motion(way)!.seconds * 780, on: moment => { if (moment === 'land') land?.(); } }); return; }
    // 沒有的，正在做別的動作就等它做完，回到待機時再換。
    if (this.boss.player.action === before) { this.swing = null; this.boss.play(id); }
  }
  shatter() {
    if (this.shifting) return;
    this.swing = null;
    if (this.idle !== 'idle' && this.pose('broken') === 'broken' && this.pose('hurt') !== 'hurt') { this.boss.play(this.pose('hurt')); return; }
    if (this.motion('broken')) this.boss.play('broken', { ms: this.motion('broken')!.seconds * 620 });
  }
  defeat() {
    if (!this.motion('defeat')) return;
    this.over = true;
    const { core, land, calm, fly, home, over } = this.beats.defeat, id = this.pose('defeat'), end = this.motion(id)!.seconds * 1000, out = this.moment(id, 'launch', end / 4700), down = this.moment(id, 'land', end / 3200), after = this.moment(id, 'recover', end / 1500);
    this.boss.play(id);
    // 動作自己的白光（一開頭、核心衝出來時）很快帶過，外面已經有閃光了。核心飛向隊伍由外面接手，動作裡那一段跳過去。
    this.pace(id, [[1, 230], [core, out], [core + 70, out + 290], [land, down], [calm - 220, down + (after - down) * .66], [calm, after - 350], [fly, end - 1600], [fly + 1, end - 1000], [over, end]], 1);
  }
  readonly gem = true;
  readonly raise = 0;
  calm() { this.swing = null; this.over = true; if (this.motion('calm')) { this.boss.play('calm'); this.boss.advance(420); } }
  flinch(ms: number) { if (this.shifting) return; this.swing = null; if (this.motion('hurt')) { this.boss.play(this.pose('hurt'), { ms }); this.boss.advance(jump); } }
  reach(form: number) { return this.pick(form).hit[0]; }
  strike(form: number, on: (moment: string) => void) {
    const { name, wind, hit } = this.pick(form);
    this.boss.play(name, { on });
    this.pace(name, [wind, hit, [hit[0] + linger, hit[1] + linger]], recovery);
  }
  private pick(form: number) {
    // 沒寫的招用第一個有命中的動作，還在做的首領也能先進戰鬥看。
    const { motions } = this.boss.player, { id } = bosses[this.id].moves[form]!, spec = battleOf(this.id).strikes[id], name = spec && motions.has(spec.action) ? this.pose(spec.action) : [...motions.values()].find(({ moments }) => moments.some(({ name }) => name === 'hit'))!.id;
    const motion = motions.get(name)!, hit = motion.touch * 1000, launch = Math.min(hit, (motion.moments.find(({ name }) => name === 'launch')?.at ?? motion.touch * .85) * 1000), { wind, swing } = spec ?? { wind: 520, swing: 150 };
    return { name, wind: [wind, launch], hit: [wind + swing, hit] } as const;
  }
  form(to: number) { this.boss.form(to); }
  override sky(moon: 0 | 1, ms: number) { this.boss.sky(moon, ms); }
  evolve(to: number) {
    this.swing = null;
    const id = this.pose(`evolve-${to + 1}`), { burst, done } = this.beats.evolve;
    if (!this.motion(id)) { this.boss.form(to, burst); return; }
    this.boss.evolve(to, undefined, id);
    // 別種站法的換階演完就回到一般的樣子。
    if (id.startsWith(`${this.idle}-`)) { this.spent = this.idle; this.idle = 'idle'; }
    const end = this.motion(id)!.seconds * 1000, change = this.moment(id, 'launch', end / 2500), after = this.moment(id, 'recover', end / 1400);
    // 蓄力很長的換階只看最後一段。動作裡蓋住整隻的白光很快帶過，新的樣子馬上看得到。
    const skip = Math.max(0, change - 1100);
    this.pace(id, [[skip ? 16 : 0, skip], [burst, change], [burst + 60, change + 220], [done, after]], 1.7);
  }
  where(mark: 'core' | 'face') { const { x, y, z }: Vector3 = this.boss.where(mark); return [x, y, z] as const; }
  protected step(ms: number) {
    const { swing } = this, small = this.fitted(), deep = this.depth();
    if (this.boss.shrink !== small) this.boss.shrink = Math.abs(small - this.boss.shrink) < .002 ? small : this.boss.shrink + (small - this.boss.shrink) * (1 - Math.exp(-ms / 130));
    if (this.boss.sink !== deep) this.boss.sink = Math.abs(deep - this.boss.sink) < .004 ? deep : this.boss.sink + (deep - this.boss.sink) * (1 - Math.exp(-ms / 130));
    if (this.lush > 0) { this.lush = Math.max(0, this.lush - ms / 900); this.boss.bloom = 1.5 * this.lush ** 1.5; }
    if (!swing) { this.boss.advance(ms); this.settle(); return; }
    const { marks, tail } = swing, now = swing.past += ms, n = marks.findIndex(([wall]) => wall > now), [wall, start] = marks.at(n < 0 ? -1 : n - 1)!, next = marks[n];
    const at = next ? start + (next[1] - start) * (now - wall) / (next[0] - wall) : start + (now - wall) * tail;
    const own = at - swing.at;
    swing.at = at;
    this.boss.advance(own);
    if (this.boss.player.action !== swing.id) this.swing = null;
    this.settle();
  }
  /** 動作播完一律接 `idle`，這隻現在站法不同就換過去。 */
  private settle() { if (this.idle !== 'idle' && this.boss.player.action === 'idle') this.boss.play(this.idle); }
  // 首領本體登記在畫面的 scope，會一起收掉。
  dispose() { this.boss.leave(); }
  private at = NaN;
  protected show(shift: number, glow: number, color: string, bump: number) {
    this.squash(bump);
    if (this.x !== this.at) { this.at = this.x; this.boss.move(this.x); }
    // 被推開只移動立牌，不必整隻重算一次。
    this.standee.place(this.x + shift, this.z, this.standee.at.y);
    if (glow > 0 || this.lit) this.standee.glow(glow, color);
    this.lit = glow > 0;
  }
  private lit = false;
  private base: readonly [x: number, y: number] | null = null;
  /** 整隻被壓扁一下、往後仰，腳底不動。疊在任何動作上，趴著被打也看得到反應。 */
  private squash(bump: number) {
    const { root } = this.boss, k = bump < .02 ? 0 : bump;
    if (!k && !this.base) return;
    this.base ??= [root.scale.x, root.scale.y];
    root.scale.x = this.base[0] * (1 + .035 * k); root.scale.y = this.base[1] * (1 - .06 * k); root.rotation.z = -.035 * k;
    if (!k) this.base = null;
  }
}

type Act = 'enter' | 'broken' | 'defeat' | 'strike' | 'evolve';
const bounce = (t: number) => t < 0 || t > 1 ? 0 : Math.sin(t * Math.PI * 2.5) * (1 - t) ** 2;
/** 還沒有動作的首領：舊版的四張圖，整張移動、壓扁和歪斜。 */
class Sketch extends Foe {
  private now = 0;
  private next = 0;
  private act: { readonly id: Act; readonly long: number; readonly hit: number; past: number; readonly on?: (moment: string) => void; sent: boolean } | null = null;
  constructor(private readonly forms: readonly Standee[], stage: Stage, x: number) { super(x, foeSpot.z, stage); this.form(0); }
  private start(id: Act, long: number, hit = Infinity, on?: (moment: string) => void) { if (this.act?.id === 'evolve') this.form(this.next); this.act = { id, long, hit, past: 0, on, sent: false }; }
  lurk() { this.enter(); this.show(0, 0, shadow, 0); }
  enter() { this.start('enter', beats.enter.over); }
  rest() { if (this.act?.id === 'evolve') this.form(this.next); this.act = null; }
  shatter() { this.start('broken', 900); }
  defeat() { this.start('defeat', beats.defeat.over, beats.defeat.calm, () => this.form(0)); }
  readonly gem = false;
  readonly raise = .1;
  calm() { this.act = null; this.form(0); }
  flinch() { /* 位移、抖動和閃白就是反應 */ }
  reach() { return 640; }
  strike(_: number, on: (moment: string) => void) { this.start('strike', 1200, 640, on); }
  form(to: number) { this.now = this.next = to; this.forms.forEach((standee, i) => { standee.root.visible = i === to; }); }
  evolve(to: number) { this.start('evolve', beats.evolve.done, beats.evolve.burst, () => this.form(to)); this.next = to; }
  where(mark: 'core' | 'face') {
    // 核心衝出來之後停在牠的左上方。
    if (mark === 'core' && this.act?.id === 'defeat' && this.act.past >= beats.defeat.core) return [this.x - 1.5, 3.3, this.z] as const;
    return [this.x, mark === 'core' ? 2.4 : 1.8, this.z] as const;
  }
  dispose() { for (const standee of this.forms) this.stage.dismiss(standee); }
  protected step(ms: number) {
    const { act } = this;
    if (!act) return;
    act.past += ms;
    if (!act.sent && act.past >= act.hit) { act.sent = true; act.on?.('hit'); }
    if (act.past >= act.long) { act.on?.('recover'); if (this.act === act) this.act = null; }
  }
  protected show(shift: number, glow: number, color: string, bump: number) {
    const { act } = this, past = act?.past ?? 0;
    // 高矮、胖瘦、往前後歪幾弧度，都以腳底為準。
    let x = this.x + shift, y = 0, tall = 1 - .06 * bump, wide = 1 + .035 * bump, lean = .035 * bump, light = 0, tint = '#ffffff';
    if (act?.id === 'enter') {
      const { land, roar, done } = beats.enter, after = (past - land) / 420, shout = Math.min(1, Math.max(0, (past - roar) / 90)) * Math.min(1, Math.max(0, (done + 160 - past) / 220));
      y = past < land ? 7.4 * (1 - (past / land) ** 2) : 0;
      tall += -.2 * bounce(after) + .09 * shout; wide += .13 * bounce(after) + .05 * shout; lean += .07 * shout;
      if (shout > 0 && !this.stage.calm) x += .035 * Math.sin(past * .11) * shout;
    }
    if (act?.id === 'strike') { const u = past / act.hit; x += u < 1 ? .55 * Math.sin(Math.min(1, u * 1.15) * Math.PI * .5) - 2.4 * Math.max(0, (u - .8) / .2) ** 2 : -1.85 * (1 - Math.min(1, (past - act.hit) / 500)) ** 2; y += u < 1 ? .5 * Math.max(0, Math.sin(u * Math.PI)) : 0; }
    if (act?.id === 'broken') tall -= .08 * Math.sin(Math.min(1, past / 900) * Math.PI);
    if (act?.id === 'evolve') {
      // 往下縮、越縮越亮，換好圖的那一刻整隻彈起來。
      const { burst } = beats.evolve, u = past / burst, after = (past - burst) / 620;
      if (u < 1) { tall -= .16 * u; wide += .06 * u; light = (this.stage.calm ? .3 : .8) * u ** 2; } else { tall += .2 * (1 - Math.min(1, after * 1.4)) ** 2 + .08 * bounce(after); wide += .07 * (1 - Math.min(1, after)) ** 2; light = (this.stage.calm ? .2 : .75) * Math.max(0, 1 - after * 3); }
    }
    if (act?.id === 'defeat') {
      // 掀起來、核心離開、趴下去，光洗過之後慢慢站穩。
      const { core, land, calm } = beats.defeat, up = Math.min(1, past / 160), drop = Math.min(1, Math.max(0, (past - core) / (land - core))), rise = Math.min(1, Math.max(0, (past - calm) / 520));
      lean += .16 * up * (1 - drop) - .1 * drop * (1 - rise); y = .5 * Math.sin(Math.min(1, past / core) * Math.PI); tall -= .2 * drop ** 2 * (1 - rise) + .07 * bounce((past - land) / 420); wide += .06 * drop * (1 - rise);
      if (past < core && !this.stage.calm) x += .05 * Math.sin(past * .09);
      if (past < calm) { light = .42 * drop; tint = shadow; } else { light = (this.stage.calm ? .3 : .8) * Math.max(0, 1 - (past - calm) / 420); tint = '#e2f8ff'; }
    }
    const standee = this.forms[this.now]!, { root } = standee, c = Math.cos(lean), s = Math.sin(lean);
    standee.place(x, this.z, y).glow(glow || light, glow ? color : tint);
    root.scale.set(wide, tall, 1); root.rotation.z = -lean;
    root.position.set(x - (c * x * wide + s * y * tall), y - (-s * x * wide + c * y * tall), 0);
  }
}

/**
 * 只載素材，不上場；傳回來的函式才讓牠站上去。同一批的其他素材可能載入失敗，先上場就沒有人收。
 * 站位要等鏡位確定才算得準，先放在大概的位置，由外面改 `x`。
 */
export async function loadFoe(scope: ResourceScope, stage: Stage, id: BossId): Promise<() => Foe> {
  const x = 3.8;
  if (bossIds().includes(id)) { const boss = await loadBoss(scope, id); return () => new Beast(boss, id, stage, x); }
  const forms = await Promise.all([0, 1, 2, 3].map(async form => {
    const source = beast(id, form), holder = document.createElement('div');
    holder.innerHTML = source;
    const svg = holder.querySelector('svg')!, { width, height } = svg.viewBox.baseVal, image = new Image();
    // 舊圖把地面的影子畫在一起，跳起來會跟著飛上天。拿掉，影子由舞台另外畫。
    for (const item of svg.querySelectorAll('ellipse')) if (Number(item.getAttribute('cy')) >= 280 && Number(item.getAttribute('ry')) <= 30) item.remove();
    svg.querySelector('.dragon > path[fill="#163259"]')?.remove();
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', String(width * 2)); svg.setAttribute('height', String(height * 2));
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width * 2; canvas.height = height * 2;
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  }));
  return () => new Sketch(forms.map(art => stage.stand({ art, height: battleOf(id).tall * .92, foot: .06 })), stage, x);
}
