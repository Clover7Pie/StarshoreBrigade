import type { Vector3 } from 'three';
import { bossIds, loadBoss } from '../../bosses/load';
import type { Boss } from '../../bosses/boss';
import type { ResourceScope } from '../../stage/resources';
import type { Stage } from '../../stage/stage';
import type { Standee } from '../../stage/standee';
import type { BossId } from '../../../hunt/roster';
import { beast, bosses } from '../facts';
import { foeSpot } from './spots';

/** 規則裡的招式代號對應到動作檔。沒列的用同名動作，再沒有就用第一個有命中的動作。 */
const moves: Readonly<Record<string, string>> = { pincer: 'claws', breaker: 'breaker', surf: 'surf', eddy: 'eddy' };

type Feat = 'enter' | 'hurt' | 'broken' | 'defeat';
/** 場上的首領：有動作的用 `Boss`，還沒畫的用舊版的圖，對外一樣。 */
export abstract class Foe {
  /** 受擊的位移和抖動，公尺。 */
  private push = 0;
  private speed = 0;
  private tremble = 0;
  /** 停住幾毫秒：重擊打中時先定格，再開始演受擊。 */
  private still = 0;
  private after: (() => void) | null = null;
  private white = 0;
  private flash = 0;
  private clock = 0;
  protected constructor(public x: number, readonly z: number, protected readonly stage: Stage) {}

  abstract play(id: Feat, on?: (moment: string) => void): void;
  /** 出招，傳回從開始到打中要幾毫秒（自然速度）。 */
  abstract strike(form: number, on: (moment: string) => void): number;
  /** 直接換成第幾階的樣子。 */
  abstract form(to: number): void;
  /** 演換階，burst 是天色該換的那一刻。 */
  abstract evolve(to: number, burst: () => void): void;
  /** 身上的一點，公尺。 */
  abstract where(mark: 'core' | 'face'): readonly [x: number, y: number, z: number];
  protected abstract step(ms: number): void;
  protected abstract show(shift: number, white: number): void;

  /** 被打中：power 0～1 是往後退多少，hold 是定格幾毫秒，white 是閃白多亮。after 在定格之後做。 */
  jolt(power: number, hold: number, white: number, after?: () => void) {
    this.speed += power * 9.5; this.tremble = Math.max(this.tremble, power);
    if (hold >= this.still) { this.still = hold; this.after = after ?? this.after; }
    this.white = white * (this.stage.calm ? .3 : 1); this.flash = 1;
  }
  abstract dispose(): void;
  advance(ms: number) {
    this.clock += ms;
    let left = ms;
    if (this.still > 0) { const used = Math.min(left, this.still); this.still -= used; left -= used; if (this.still <= 0) { const { after } = this; this.after = null; after?.(); } }
    // 往後退再彈回來。時間切小塊，倍速時才不會彈過頭。
    for (let rest = ms / 1000; rest > 0; rest -= .008) { const d = Math.min(rest, .008); this.speed += (-190 * this.push - 19 * this.speed) * d; this.push += this.speed * d; }
    this.tremble *= Math.exp(-ms / 90); this.flash = Math.max(0, this.flash - ms / 85);
    if (left > 0) this.step(left);
    const shake = this.stage.calm ? 0 : this.tremble * .16 * Math.sin(this.clock * .13);
    this.show(this.push + shake, this.white * this.flash ** 1.6);
  }
}

class Beast extends Foe {
  private readonly standee: Standee;
  constructor(private readonly boss: Boss, private readonly id: BossId, stage: Stage, x: number) {
    super(x, foeSpot.z, stage);
    this.standee = boss.join(stage, { x, z: foeSpot.z, height: foeSpot.height });
  }
  play(id: Feat, on?: (moment: string) => void) { if (this.boss.player.motions.has(id)) this.boss.play(id, { on }); }
  strike(form: number, on: (moment: string) => void) {
    const { motions } = this.boss.player, { id } = bosses[this.id].moves[form]!, name = [moves[id], id].find(name => name && motions.has(name)) ?? [...motions.values()].find(({ moments }) => moments.some(({ name }) => name === 'hit'))!.id;
    this.boss.play(name, { on });
    return motions.get(name)!.touch * 1000;
  }
  form(to: number) { this.boss.form(to); }
  evolve(to: number, burst: () => void) {
    if (!this.boss.player.motions.has(`evolve-${to + 1}`)) { this.boss.form(to, 600); burst(); return; }
    this.boss.evolve(to, { on: moment => { if (moment === 'launch') burst(); } });
  }
  where(mark: 'core' | 'face') { const { x, y, z }: Vector3 = this.boss.where(mark); return [x, y, z] as const; }
  protected step(ms: number) { this.boss.advance(ms); }
  // 首領本體登記在畫面的 scope，會一起收掉。
  dispose() { this.boss.leave(); }
  private at = NaN;
  protected show(shift: number, white: number) {
    const x = Math.round((this.x + shift) * 1e3) / 1e3;
    // 換位置要重畫整隻，沒動就不換。
    if (x !== this.at) { this.at = x; this.boss.move(x); }
    if (white > 0 || this.lit) this.standee.glow(white, '#ffffff');
    this.lit = white > 0;
  }
  private lit = false;
}

/** 還沒有動作的首領：舊版的四張圖，整張移動。 */
class Sketch extends Foe {
  private now = 0;
  private act: { readonly id: string; readonly long: number; readonly hit: number; past: number; readonly on?: (moment: string) => void; sent: boolean } | null = null;
  private gone = 0;
  constructor(private readonly forms: readonly Standee[], stage: Stage, x: number) { super(x, foeSpot.z, stage); this.form(0); }
  play(id: Feat, on?: (moment: string) => void) { this.act = { id, long: { enter: 700, hurt: 320, broken: 900, defeat: 1600 }[id], hit: id === 'enter' ? 350 : Infinity, past: 0, on: id === 'enter' ? () => on?.('land') : on, sent: false }; }
  strike(_: number, on: (moment: string) => void) { this.act = { id: 'strike', long: 1500, hit: 760, past: 0, on, sent: false }; return 760; }
  form(to: number) { this.now = to; this.forms.forEach((standee, i) => { standee.root.visible = i === to; }); }
  evolve(to: number, burst: () => void) { this.form(to); this.act = { id: 'broken', long: 900, hit: Infinity, past: 0, sent: false }; this.jolt(.2, 0, 1); burst(); }
  where(mark: 'core' | 'face') { return [this.x, mark === 'core' ? 2.4 : 1.8, this.z] as const; }
  dispose() { for (const standee of this.forms) this.stage.dismiss(standee); }
  protected step(ms: number) {
    const { act } = this;
    if (!act) return;
    act.past += ms;
    if (!act.sent && act.past >= act.hit) { act.sent = true; act.on?.('hit'); }
    if (act.past >= act.long) { if (act.id === 'defeat') this.gone = 1; act.on?.('recover'); if (this.act === act) this.act = null; }
  }
  protected show(shift: number, white: number) {
    const { act } = this, t = act ? Math.min(1, act.past / act.long) : 0;
    let x = this.x + shift, y = 0, fade = this.gone ? .35 : 1;
    if (act?.id === 'enter') y = 4 * (1 - Math.min(1, t * 2)) ** 2;
    if (act?.id === 'strike') { const u = act.past / act.hit; x += u < 1 ? .55 * Math.sin(Math.min(1, u * 1.15) * Math.PI * .5) - 2.4 * Math.max(0, (u - .8) / .2) ** 2 : -1.85 * (1 - Math.min(1, (act.past - act.hit) / 500)) ** 2; y += u < 1 ? .5 * Math.max(0, Math.sin(u * Math.PI)) : 0; }
    if (act?.id === 'defeat') fade = 1 - .65 * t;
    const standee = this.forms[this.now]!;
    standee.place(x, this.z, y).glow(white, '#ffffff').fade(fade);
  }
}

/** 站位要等鏡位確定才算得準，先放在大概的位置，由外面改 `x`。 */
export async function loadFoe(scope: ResourceScope, stage: Stage, id: BossId): Promise<Foe> {
  const x = 3.8;
  if (bossIds().includes(id)) return new Beast(await loadBoss(scope, id), id, stage, x);
  const forms = await Promise.all([0, 1, 2, 3].map(async form => {
    const source = beast(id, form), holder = document.createElement('div');
    holder.innerHTML = source;
    const svg = holder.querySelector('svg')!, { width, height } = svg.viewBox.baseVal, image = new Image();
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', String(width * 2)); svg.setAttribute('height', String(height * 2));
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width * 2; canvas.height = height * 2;
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  }));
  return new Sketch(forms.map(art => stage.stand({ art, height: foeSpot.height * .92, foot: .06 })), stage, x);
}
