// 兩張牌用絲連著的首領（蛛后）：牌角的絲結、拉到隊友頭像的絲線、頭像旁的小牌、帶動的標籤，以及觸發時沿著絲跑過去的光和隊友的消牌列。
// 誰連著誰讀戰況的 `mark.link`；帶動誰、幾連一律讀核心預覽和演出清單的 `linked`，這裡不算規則。
import type { BossId } from '../../../hunt/roster';
import { battleOf, type Web as Look } from '../../bosses/battle';
import type { BattleSetup, BattleState, PairPreview, SeatState } from '../../core';
import { settings } from '../../shell/settings';
import { html } from '../../ui/dom';
import { cardImage, face, tint } from '../faces';
import { cardName } from '../facts';
import { type HandLayout, slotAt } from '../layout';
import type { BattleSession, Cue, Move } from '../session';
import { ball, styleOf } from './knots';
import type { Words } from './words';

const ns = 'http://www.w3.org/2000/svg';
export const webOf = (boss: BossId): Look | undefined => battleOf(boss).mechanic?.web;
/** 絲的一端：誰手上的哪一張。 */
export interface End { readonly seat: number; readonly id: number; readonly color: number }
/** 每條絲的兩端。這一波裡誰連著誰不會變，牌消掉之後也查得到。 */
export type Threads = ReadonlyMap<number, readonly End[]>;
export const threadsOf = ({ rows }: Pick<BattleState, 'rows'>): Threads => {
  const all = new Map<number, End[]>();
  rows.forEach(({ hand }, seat) => { for (const { id, color, mark } of hand) if (mark?.link != null) all.set(mark.link, [...all.get(mark.link) ?? [], { seat, id, color }]); });
  return all;
};
type Linked = NonNullable<PairPreview['linked']>[number];
/** 一次帶動：沿著哪一條絲、從誰那張到誰那張。 */
export interface Tug { readonly link: number; readonly from: End; readonly to: End }
/** 這次連動是哪條絲帶來的：她依序消掉的牌裡，最早一張另一端已經先消掉（`gone`）的那一條。 */
export function tugOf(threads: Threads, { seat, cards }: Pick<Linked, 'seat' | 'cards'>, gone: (id: number) => boolean): Tug | null {
  for (const id of cards) for (const [link, ends] of threads) {
    const to = ends.find(end => end.seat === seat && end.id === id), from = ends.find(end => end !== to);
    if (to && from && gone(from.id)) return { link, from, to };
  }
  return null;
}
/** 一道指令會怎麼帶動。 */
export interface Pulls {
  /** 會被拉動的絲。 */
  readonly links: ReadonlySet<number>;
  /** 被帶動的人，依先後；同一個人被帶動兩次就有兩個連數。 */
  readonly seats: readonly { readonly seat: number; readonly link: number; readonly chains: readonly number[] }[];
}
const none: Pulls = { links: new Set(), seats: [] };
/** hand 是出手前的牌，plan 是核心的預覽。這一下就打倒首領時核心不給 \`linked\`，也就什麼都不標。 */
export function pullsOf(threads: Threads, hand: readonly { readonly id: number }[], plan: Pick<PairPreview, 'hand' | 'linked' | 'defeats'> | null): Pulls {
  if (!plan?.linked?.length || plan.defeats) return none;
  const kept = new Set(plan.hand.map(card => card.id)), gone = new Set(hand.filter(card => !kept.has(card.id)).map(card => card.id)), links = new Set<number>(), seats: { seat: number; link: number; chains: number[] }[] = [];
  for (const one of plan.linked) {
    const tug = tugOf(threads, one, id => gone.has(id)), known = seats.find(({ seat }) => seat === one.seat);
    for (const id of one.cards) gone.add(id);
    if (tug) links.add(tug.link);
    if (known) known.chains.push(one.chain); else seats.push({ seat: one.seat, link: tug?.link ?? 1, chains: [one.chain] });
  }
  return { links, seats };
}
/** 配這一張比第一張多帶動到的人。第一張自己連著誰，亮起來的絲已經說了。 */
export function moreThan(threads: Threads, seat: number, first: number, plan: Pick<PairPreview, 'linked' | 'defeats'> | undefined): readonly number[] {
  if (!plan?.linked || plan.defeats) return [];
  const own = [...threads.values()].find(ends => ends.some(({ id }) => id === first))?.find(({ id }) => id !== first)?.seat;
  return [...new Set(plan.linked.map(one => one.seat))].filter(other => other !== own && other !== seat);
}

/** 先記著、還沒消的牌在等什麼。替隊友選的時候等的是玩家自己，不能寫成等隊友。 */
export const waitingSaid = (seat: number, me: number, aiding: number | null, nameOf: (seat: number) => string) =>
  aiding === seat && seat !== me ? '選完要斬的牌，這張就會消' : seat === me ? '等援護選完，這張就會消' : `等${nameOf(seat)}那邊援護完，這張就會消`;

const plainText = (text: string) => text.replace(/[&<>"]/g, letter => `&#${letter.charCodeAt(0)};`);
/** 牌角的絲結怎麼畫、怎麼唸。key 變了才重畫。 */
export interface Knot { readonly key: string; readonly html: string; readonly say: string }
/** 正在演的一次帶動。 */
interface Pull extends Tug {
  readonly entry: Move;
  /** 玩家這一招帶出來的，隊友那邊要寫消了哪些牌、幾連。 */
  readonly mine: boolean;
  /** wait 等自己那張先消；run 光在跑；due 光到了、等位置；show 正在寫；其他人的跑完就結束。 */
  stage: 'wait' | 'run' | 'due' | 'show' | 'done';
  past: number;
  /** 等空位時，下一次再找的時間。找一次要整場重量，不能每格都找。 */
  retry: number;
  board: HTMLElement | null;
  step: number;
}
export interface WebView {
  readonly state: BattleState;
  /** 正在看誰的牌：平常是自己，選援護時是要幫的人。 */
  readonly seat: number;
  readonly helping: boolean;
  readonly layout: HandLayout;
  /** 畫面上這排牌的順序（代號）。 */
  readonly hand: SeatState['hand'];
  /** 選起來的那張。 */
  readonly pick: number | null;
  readonly plan: (Pick<PairPreview, 'hand' | 'linked' | 'defeats'>) | null;
}
/** 光跑完一條絲、消牌列每一下、最後停留，毫秒。 */
const running = 380, beat = 170, lasting = 900, waitingFor = 2600, patient = 1500, again = 120;

export class Web {
  /** 平常的絲線，在手牌和戰況列後面。 */
  readonly lines = html(`<div class="web-lines" aria-hidden="true"><svg></svg></div>`);
  /** 頭像旁的小牌、跑過去的光，在最上面。 */
  readonly over = html(`<div class="web-over" aria-hidden="true"><div class="web-ends"></div><svg></svg></div>`);
  private threads: Threads = new Map();
  private readonly pulls: Pull[] = [];
  /** 每條絲最後畫在哪裡，牌消掉之後光還要沿著它跑。start 是哪一張牌那頭。 */
  private readonly paths = new Map<number, { readonly d: string; readonly start: number }>();
  private readonly slots = new Map<HTMLElement, { readonly x: number; readonly y: number; readonly w: number; readonly h: number }>();
  private drawn = '';
  private readonly crew: number;
  private readonly look: Look;
  private view: WebView | null = null;
  private rail = 0;

  constructor(private readonly setup: BattleSetup, private readonly session: BattleSession, private readonly me: () => number, private readonly nameOf: (seat: number) => string, private readonly say: (text: string) => void) {
    this.crew = setup.seats.length; this.look = webOf(setup.boss)!;
    this.sync();
  }
  words: Pick<Words, 'board' | 'unboard' | 'reserve'> | null = null;

  /** 戰況整個換過：照現在的重擺，跑到一半的光收掉。 */
  sync() { this.reset(this.session.battle.state()); }
  private reset(state: BattleState) {
    for (const pull of this.pulls) this.close(pull);
    this.pulls.length = 0; this.moved = []; this.paths.clear(); this.drawn = '';
    this.threads = threadsOf(state);
    this.words?.reserve(false);
    this.light();
  }

  // ── 查詢 ──
  private find(id: number) { for (const [link, ends] of this.threads) { const own = ends.find(end => end.id === id); if (own) return { link, own, peer: ends.find(end => end !== own) }; } return null; }
  /** 對方還在選援護的牌，核心先記著，選完才消。 */
  waits(id: number) { return this.session.battle.state().encounter.pending.includes(id); }
  /** 牌角的絲結。沒有綁絲、或另一端早就不在了是 null。 */
  knot(id: number): Knot | null {
    const found = this.find(id);
    if (!found?.peer) return null;
    const { link, own, peer } = found, { boss, seats } = this.setup, [color] = styleOf(this.look, link), solo = peer.seat === own.seat, wait = this.waits(id), { hero } = seats[peer.seat]!, card = cardName(boss, peer.color);
    const place = solo ? this.session.shown.rows[own.seat]!.hand.findIndex(one => one.id === peer.id) + 1 : 0;
    return { key: `${link}/${peer.seat}/${peer.color}/${wait}`,
      html: `<span class="seal knot ${solo ? 'one' : ''} ${wait ? 'wait' : ''}" aria-hidden="true" style="--c:${color};--tint:var(--${tint(hero)})">${solo ? ball(color, link) : `<span class="pic">${face(hero)}</span>`}<img class="suit" src="${cardImage(boss, peer.color)}" alt="" draggable="false">${wait ? '<b class="glass"></b>' : ''}</span>`,
      say: wait ? this.waiting(own.seat) : solo ? place ? `和第 ${place} 張${card}連著` : `和${card}連著` : `連著${this.who(peer.seat)}的${card}` };
  }
  private who(seat: number) { return seat === this.me() ? '你' : this.nameOf(seat); }
  /** 玩家正在替誰選要斬的牌，沒有就是 null。 */
  aiding: () => number | null = () => null;
  private waiting(seat: number) { return waitingSaid(seat, this.me(), this.aiding(), this.nameOf); }
  /** 配這一張會多帶動到誰，畫在牌的左下角。 */
  more(first: number, plan: PairPreview | undefined) { return this.crew < 2 ? [] : moreThan(this.threads, this.me(), first, plan); }
  moreMark(seats: readonly number[]) { return `<span class="pull">${seats.map(seat => { const { hero } = this.setup.seats[seat]!; return `<i style="--tint:var(--${tint(hero)})">${face(hero)}</i>`; }).join('')}</span>`; }
  moreSaid(seats: readonly number[]) { return seats.length ? `也會帶動${seats.map(seat => this.nameOf(seat)).join('、')}` : ''; }
  private read(seat: number, plan: WebView['plan']) { return pullsOf(this.threads, this.session.battle.state().rows[seat]!.hand, plan); }
  /** 預覽列上的標籤：帶動誰、幾連。small 是最窄的手機。wide 是大約多寬。 */
  tag(seat: number, plan: NonNullable<WebView['plan']>, small: boolean): { readonly html: string; readonly wide: number } | null {
    const { seats } = this.read(seat, plan);
    if (!seats.length) return null;
    const solo = this.crew < 2, brief = small || seats.length > 1, each = seats.map(({ seat: other, link, chains }) => {
      const { hero } = this.setup.seats[other]!, count = `<em>${chains.join('＋')}</em> 連`;
      return solo ? `<span>${this.look.name} ${count}</span>` : `<i class="who" style="--c:${styleOf(this.look, link)[0]};--tint:var(--${tint(hero)})">${face(hero)}</i><span>${brief ? '' : plainText(this.who(other)) + ' '}${count}</span>`;
    });
    const extra = seats.reduce((sum, { chains }) => sum + (chains.length - 1) * 24, 0);
    return { html: `<span class="pulls">${small || solo ? '' : '帶動'}${each.join('')}</span>`, wide: extra - (small && !solo ? 34 : 0) + (solo ? 92 : (small ? 22 : 56) + seats.length * (brief ? 66 : 74 + [...this.who(seats[0]!.seat)].length * 9)) };
  }
  /** 預覽的文字版。 */
  said(seat: number, plan: NonNullable<WebView['plan']>) {
    return this.read(seat, plan).seats.map(({ seat: other, chains }) => this.crew < 2 ? `${this.look.name}帶動另一端 ${chains.join('、')} 連` : `帶動${this.who(other)} ${chains.join('、')} 連`).join('，');
  }
  /** 玩家剛才那一招帶動了誰，播完時唸。 */
  get after(): string { return this.moved.map(({ to, entry }) => `帶動${this.nameOf(to.seat)} ${hitsOf(entry).length} 連`).join('，'); }
  private moved: Pull[] = [];

  // ── 平常的樣子 ──
  /** 畫面大小變了：量頭像的位置。rail 是戰況列的上緣。 */
  fit(mates: HTMLElement, rail: number) {
    this.rail = rail; this.drawn = ''; this.slots.clear();
    for (const el of mates.querySelectorAll<HTMLElement>('.mate-card')) this.slots.set(el, { x: mates.offsetLeft + el.offsetLeft, y: mates.offsetTop + el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  }
  private slot(seat: number) { for (const [el, box] of this.slots) if (el.dataset.seat === String(seat)) return box; return null; }
  /** 頭像旁要不要還畫著這張小牌。光還沒到的先留著。 */
  private there(end: End, state: BattleState) { return state.rows[end.seat]!.hand.some(({ id }) => id === end.id) || this.pulls.some(pull => pull.to.id === end.id && (pull.stage === 'wait' || pull.stage === 'run')); }

  render(view: WebView) {
    this.view = view;
    const { state, seat, layout, hand, pick, plan, helping } = view, live = state.phase === 'play' && state.boss > 0;
    this.lines.hidden = this.over.hidden = !live && !this.pulls.length;
    const { links, seats } = this.read(seat, plan), chosen = pick === null || plan ? null : this.find(pick)?.link ?? null, lit = new Set([...links, ...chosen === null ? [] : [chosen]]);
    const shown = live ? [...this.threads].filter(([, ends]) => ends.length === 2 && ends.every(end => this.there(end, state))) : [];
    const wait = helping ? hand.find(({ id }) => this.waits(id)) : undefined;
    const key = JSON.stringify([shown.map(([link]) => link), seat, helping, wait?.id, [...lit], seats, hand.map(({ id }) => id), layout.x, layout.y, layout.cw, layout.per, layout.rows, this.rail, [...this.slots.keys()].map(el => el.dataset.seat), this.pulls.filter(({ stage }) => stage === 'wait' || stage === 'run').map(({ link }) => link)]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.rail = layout.rail;
    // 頭像旁的小牌：和正在看的人連著的靠頭像，絲線從頭像和小牌中間往下走，不從場上的人前面過；別人之間的暗一點。
    const box = this.over.querySelector<HTMLElement>('.web-ends')!, spots = new Map<number, readonly [x: number, y: number]>();
    let lane = Infinity;
    const cells = this.crew < 2 ? [] : this.setup.seats.flatMap((_, other) => {
      const at = other === seat ? null : this.slot(other), kept = [...this.threads].flatMap(([link, ends]) => { const end = ends.find(end => end.seat === other); return live && ends.length === 2 && end && this.there(end, state) ? [{ link, end, near: ends.some(end => end.seat === seat) }] : []; });
      if (!at) return [];
      kept.sort((a, b) => Number(b.near) - Number(a.near) || a.link - b.link);
      const low = kept.length > 2 && at.h < 54, wide = low ? 14 : 16, tall = low ? 17 : 20, rows = Math.ceil(kept.length / 2), top = at.y + (at.h - rows * tall - (rows - 1) * 7) / 2;
      const pulled = seats.find(one => one.seat === other);
      return [...kept.map(({ link, end, near }, i) => {
        const x = at.x + at.w + 17 + i % 2 * (wide + 7), y = top + Math.floor(i / 2) * (tall + 7);
        spots.set(end.id, [x + wide / 2, y + tall / 2]); lane = Math.min(lane, x - 8);
        return `<i class="${near ? '' : 'far'} ${lit.has(link) ? 'on' : ''}" data-link="${link}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${wide}px;height:${tall}px;--c:${styleOf(this.look, link)[0]}"><img src="${cardImage(this.setup.boss, end.color)}" alt=""></i>`;
      }), ...pulled ? [`<b class="gain" style="left:${at.x + (at.h < 54 ? 34 : 0)}px;top:${at.y + at.h - 41}px;width:${at.w - (at.h < 54 ? 34 : 0)}px">${pulled.chains.join('＋')}<small> 連</small></b>`] : []];
    });
    // 等著的說明貼在手牌上緣、對著那張牌，讓開左邊「選一張」那句。
    if (wait) cells.push(`<p class="web-wait" style="top:${(layout.rail - 38).toFixed(1)}px"><b class="glass"></b>${plainText(this.waiting(seat))}</p>`);
    box.innerHTML = cells.join('');
    const told = box.querySelector<HTMLElement>('.web-wait'), asked = Math.max(0, ...[...this.slots.values()].map(({ x, w }) => x + w)) + 215;
    if (wait && told) told.style.left = `${Math.max(asked, Math.min(layout.x + slotAt(layout, hand.indexOf(wait))[0] + layout.cw / 2 - told.offsetWidth / 2, this.over.clientWidth - told.offsetWidth - 110)).toFixed(1)}px`;
    // 絲線：從小牌往左、往下走到地面，沿著手牌上緣拉到那張牌的上方再下去，不從人的臉上過。
    const knots = new Map(hand.map(({ id }, index) => { const [x, y] = slotAt(layout, index); return [id, [layout.x + x + layout.cw - 1, layout.y + y + 2] as const]; }));
    let order = 0;
    const paths = shown.map(([link, ends]) => {
      const mine = ends.filter(end => knots.has(end.id)), on = lit.has(link), [color, dash] = styleOf(this.look, link);
      let d = '', start = ends[0]!.id;
      if (mine.length === 2) {
        const [a, b] = mine.map(end => ({ id: end.id, at: knots.get(end.id)! })).sort((a, b) => a.at[0] - b.at[0]) as [{ id: number; at: readonly [number, number] }, { id: number; at: readonly [number, number] }];
        const high = Math.min(a.at[1], b.at[1]) - 7 - 3 * order++; start = a.id;
        d = `M${dot(a.at)}Q${a.at[0].toFixed(1)} ${high.toFixed(1)} ${(a.at[0] + 14).toFixed(1)} ${high.toFixed(1)}L${(b.at[0] - 14).toFixed(1)} ${high.toFixed(1)}Q${b.at[0].toFixed(1)} ${high.toFixed(1)} ${dot(b.at)}`;
      } else if (mine.length === 1) {
        const own = mine[0]!, peer = ends.find(end => end !== own)!, from = spots.get(peer.id), to = knots.get(own.id)!;
        if (!from) return '';
        const side = lane - 4 * order, floor = layout.rail - 4 - 5 * order++, bend = Math.min(26, Math.max(4, (floor - from[1]) / 2)), way = Math.sign(to[0] - side) || 1, turn = Math.min(18, Math.abs(to[0] - side) / 2); start = peer.id;
        d = `M${dot(from)}L${(side + 6).toFixed(1)} ${from[1].toFixed(1)}Q${side.toFixed(1)} ${from[1].toFixed(1)} ${side.toFixed(1)} ${(from[1] + Math.min(6, bend)).toFixed(1)}L${side.toFixed(1)} ${(floor - bend).toFixed(1)}Q${side.toFixed(1)} ${floor.toFixed(1)} ${(side + way * Math.min(turn, bend)).toFixed(1)} ${floor.toFixed(1)}L${(to[0] - way * turn).toFixed(1)} ${floor.toFixed(1)}Q${to[0].toFixed(1)} ${floor.toFixed(1)} ${to[0].toFixed(1)} ${(floor + 14).toFixed(1)}L${dot(to)}`;
      } else {
        const [a, b] = ends.map(end => spots.get(end.id)); if (!a || !b) return '';
        const out = Math.max(a[0], b[0]) + 14; d = `M${dot(a)}Q${out.toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)} ${dot(b)}`;
      }
      this.paths.set(link, { d, start });
      return `<g class="${mine.length ? '' : 'far'} ${on ? 'on' : ''}" data-link="${link}"><path class="rim" d="${d}"/><path d="${d}" stroke="${color}" stroke-dasharray="${on ? '' : dash}"/></g>`;
    });
    this.lines.querySelector('svg')!.innerHTML = paths.join('');
  }

  // ── 觸發 ──
  cue(cue: Cue) {
    if (cue.kind === 'wave') return this.reset(cue.entry.state);
    if (cue.kind === 'end') return this.reset(this.session.shown);
    if (cue.kind !== 'act') return;
    if (cue.entry.act !== 'linked') { if (cue.entry.seat === this.me()) this.moved = []; return; }
    const { entry } = cue, core = this.session.battle.state();
    const tug = tugOf(this.threads, { seat: entry.seat, cards: hitsOf(entry).flatMap(({ cards }) => cards.map(({ id }) => id)) }, id => !core.rows.some(({ hand }) => hand.some(card => card.id === id)));
    if (!tug) return;
    const me = this.me(), mine = tug.from.seat === me || this.pulls.some(pull => pull.mine && pull.to.seat === tug.from.seat);
    const pull: Pull = { ...tug, entry, mine, stage: 'wait', past: 0, retry: 0, board: null, step: 0 };
    this.pulls.push(pull);
    if (mine && tug.to.seat !== me) this.moved.push(pull);
    // 被隊友帶動：說清楚是誰。
    if (tug.to.seat === me && tug.from.seat !== me) this.say(`${this.nameOf(tug.from.seat)}帶動了你的${cardName(this.setup.boss, tug.to.color)}`);
  }
  /** 她的連數寫在消牌列上，場上就不再寫一次。 */
  counts(entry: Move) { return this.pulls.some(pull => pull.entry === entry && pull.mine && pull.to.seat !== this.me()); }

  /** 每格呼叫。暫停時不呼叫，光也停著。 */
  step(ms: number) {
    if (!this.pulls.length) return;
    const time = ms * this.session.speed, { shown, acting } = this.session, me = this.me();
    if (this.crew > 1) this.words?.reserve(acting.has(me));
    for (const pull of [...this.pulls]) {
      pull.past += time;
      const { from, to } = pull, own = to.seat === me;
      if (pull.stage === 'wait') {
        // 自己那張先消，光才從那裡出發。自己的牌被帶動時牌馬上就要消了，光和她的出招同時走。
        if (!own && shown.rows[from.seat]!.hand.some(({ id }) => id === from.id)) continue;
        pull.stage = 'run'; pull.past = 0; this.drawn = '';
        if (own && from.seat !== me) this.pulled(pull);
      } else if (pull.stage === 'run' && pull.past >= running) {
        pull.stage = pull.mine && !own ? 'due' : 'done'; pull.past = 0; this.drawn = '';
      } else if (pull.stage === 'due') {
        // 一次最多兩列，而且要有空位；等太久就不寫，傷害從血條看得到。
        const free = pull.past >= pull.retry && this.pulls.filter(({ stage }) => stage === 'show').length < 2;
        if (free) pull.retry = pull.past + again;
        if (free && this.row(pull, pull.past < patient)) { pull.stage = 'show'; pull.past = 0; } else if (pull.past > waitingFor) pull.stage = 'done';
      } else if (pull.stage === 'show') {
        const hits = hitsOf(pull.entry), at = Math.min(hits.length, 1 + Math.floor(pull.past / beat));
        if (at !== pull.step) this.count(pull, at);
        if (pull.past > hits.length * beat + lasting) pull.stage = 'done';
      } else if (pull.stage === 'done' && !(own && acting.has(me)) && (!own || pull.past > lasting)) {
        this.close(pull); this.pulls.splice(this.pulls.indexOf(pull), 1); this.drawn = '';
      }
    }
    if (!this.pulls.length) this.words?.reserve(false);
    if (!this.drawn && this.view) this.render({ ...this.view, state: shown });
    this.light();
  }
  private close(pull: Pull) { if (pull.board) { this.words?.unboard('web' + pull.link); pull.board.remove(); pull.board = null; } }

  /** 消牌列最高擺到哪裡：在「弱點」下面，有「打倒就跳過第四階」那一條時再往下。 */
  private get high() { const top = Math.min(...[...this.slots.values()].map(({ y }) => y)), banner = this.over.parentElement?.querySelector('.banner'); return top + (banner?.childNodes.length ? 88 : 56); }
  /** 隊友那邊消了哪些牌、幾連：放在她的頭像右邊。near 是自己的連數還佔著那裡時先不擺，等它收掉。 */
  private row(pull: Pull, near: boolean): boolean {
    const at = this.slot(pull.to.seat), hits = hitsOf(pull.entry), { hero } = this.setup.seats[pull.to.seat]!, { boss } = this.setup;
    if (!at || !this.words) return true;
    const cards = hits.flatMap(({ cards }, i) => cards.map(({ color }) => ({ color, i }))), narrow = this.over.clientWidth < 700;
    // 擠不下就少畫幾張，再不行只留頭像和連數。
    for (const most of [narrow ? 6 : 9, 4, 0]) {
      const left = cards.length - most, kept = left > 0 ? cards.slice(0, most) : cards;
      const el = html(`<div class="web-row" data-seat="${pull.to.seat}" style="--c:${styleOf(this.look, pull.link)[0]};--tint:var(--${tint(hero)})"><i class="who">${face(hero)}</i>${kept.map(({ color, i }) => `<img data-hit="${i}" src="${cardImage(boss, color)}" alt="">`).join('')}${left > 0 && most ? `<small class="rest">＋${left}</small>` : ''}<b><u>1</u><small> 連</small></b></div>`);
      if (!this.words.board('web' + pull.link, el, { x: at.x + at.w + 66, y: at.y + at.h / 2 - 16, from: [at.x + at.w + 66, this.high], ...near ? { reach: 110 } : {} })) continue;
      pull.board = el; this.count(pull, 1);
      return true;
    }
    return false;
  }
  private count(pull: Pull, at: number) {
    pull.step = at;
    if (!pull.board) return;
    pull.board.querySelector('u')!.textContent = String(at);
    for (const card of pull.board.querySelectorAll<HTMLElement>('[data-hit]')) card.classList.toggle('pop', Number(card.dataset.hit) < at);
  }
  /** 被隊友帶動：牌的上方寫是誰。 */
  private pulled(pull: Pull) {
    const { view } = this, { hero } = this.setup.seats[pull.from.seat]!, spot = this.paths.get(pull.link);
    if (!view || !this.words) return;
    const index = view.hand.findIndex(({ id }) => id === pull.to.id), x = index < 0 || !spot ? .5 * this.over.clientWidth : view.layout.x + slotAt(view.layout, index)[0];
    const el = html(`<div class="web-row by" style="--c:${styleOf(this.look, pull.link)[0]};--tint:var(--${tint(hero)})"><i class="who">${face(hero)}</i><b><small></small></b></div>`);
    el.querySelector('small')!.textContent = `${this.nameOf(pull.from.seat)}帶動！`;
    if (this.words.board('web' + pull.link, el, { x: x - 30, y: view.layout.rail - 40, from: [this.lines.clientWidth * .16, this.high] })) pull.board = el;
  }

  /** 沿著絲跑的光。減少動態時整條亮一下，不移動。 */
  private light() {
    const svg = this.over.querySelector('svg')!, going = this.pulls.filter(({ stage }) => stage === 'run');
    if (!going.length) { if (svg.firstChild) svg.replaceChildren(); return; }
    const calm = settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches, ids = new Set(going.map(({ link }) => String(link)));
    for (const old of [...svg.children] as SVGElement[]) if (!ids.has(old.dataset.link!)) old.remove();
    for (const { link, from, past } of going) {
      const path = this.paths.get(link);
      if (!path) continue;
      let group = svg.querySelector<SVGGElement>(`[data-link="${link}"]`);
      if (!group) {
        group = document.createElementNS(ns, 'g'); group.dataset.link = String(link);
        group.innerHTML = `<path class="glow" d="${path.d}" stroke="${styleOf(this.look, link)[0]}"/><path class="tail" d="${path.d}"/><circle r="7" fill="#fff" stroke="${styleOf(this.look, link)[0]}" stroke-width="4"/>`;
        svg.append(group);
      }
      const [glow, tail, head] = [...group.children] as [SVGPathElement, SVGPathElement, SVGCircleElement], long = tail.getTotalLength(), t = Math.min(1, past / running), near = path.start === from.id ? t : 1 - t;
      head.style.display = tail.style.display = calm ? 'none' : '';
      glow.style.opacity = String(calm ? .9 : .55);
      const { x, y } = tail.getPointAtLength(long * near), len = Math.min(long * .3, 90), begin = path.start === from.id ? long * near - len : long * near;
      head.setAttribute('cx', x.toFixed(1)); head.setAttribute('cy', y.toFixed(1));
      tail.setAttribute('stroke-dasharray', `${len.toFixed(1)} ${(long + len).toFixed(1)}`); tail.setAttribute('stroke-dashoffset', (-begin).toFixed(1));
    }
  }
}
const dot = ([x, y]: readonly [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const hitsOf = (entry: Move) => entry.steps.filter(step => step.kind === 'hit');
