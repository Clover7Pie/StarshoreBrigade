import type { Stage } from '../../stage/stage';
import type { Blast, Casing, Sky } from '../../bosses/battle';
import { html, icon } from '../../ui/dom';
import type { BossId } from '../../../hunt/roster';
import { blastTag, snuffed, snuffing } from './bombs';
import { lunarTag } from './lunar';
import { skyIcon } from './weather';
import { shattered, shattering } from './casing';

type At = readonly [x: number, y: number, z: number];
type Box = readonly [left: number, top: number, right: number, bottom: number];
interface Mate { readonly el: HTMLElement; readonly label: string | null; readonly points: number; readonly tint: string; readonly at: At; /** 最想放的地方，左上角。 */ readonly x: number; readonly y: number; readonly wide: number; readonly tall: number; /** 不能擺到這裡的左邊、上面。 */ readonly from?: readonly [left: number, top: number]; box: Box }
/** 大字剛出來時放大幾倍、消失前往上飄多少像素。和 battle.css 的 damage 動畫一致。 */
const pop = 1.7, drift = 12;
/** 首領的名字和血條到畫面上方多少像素為止，再加上指玩家的箭頭多高。 */
const topmost = 66;
/** 血條和階段刻度的下緣，像素。 */
const barred = 58;
const touching = (a: Box, b: Box, gap: number) => a[0] < b[2] + gap && a[2] > b[0] - gap && a[1] < b[3] + gap && a[3] > b[1] - gap;
/** 一行字大約幾個字寬：中文 1，數字和空格比較窄。 */
const lengthOf = (text: string) => [...text].reduce((sum, letter) => sum + (letter === ' ' ? .28 : letter < '\x7f' ? .62 : 1), 0);
/** 場上的字：連數、傷害、守住、扣血。跟著場景裡的位置出現，出現後就留在原地。 */
export class Words {
  readonly el = html(`<div class="actors" aria-hidden="true"><i class="here"></i><div class="fx"></div></div>`);
  private readonly fx = this.el.querySelector<HTMLElement>('.fx')!;
  private readonly here = this.el.querySelector<HTMLElement>('.here')!;
  private readonly timers = new Set<number>();
  private rows = 0;

  constructor(private readonly stage: Stage) {}

  /** ground 是地面在畫面上多高（像素）。場地越高，字越大。 */
  fit(ground: number) {
    this.scale = Math.min(1.7, Math.max(1, ground / 212)); this.tall = this.el.clientHeight || 1; this.wide = this.el.clientWidth || 1;
    this.plate = null; this.ground = ground;
    this.el.style.setProperty('--ground', ground + 'px'); this.el.style.setProperty('--u', this.scale.toFixed(3));
  }
  private scale = 1;
  private tall = 1;
  private wide = 1;
  private ground = 0;
  /** 「下一招」的牌子在哪裡，字不能壓到它。牌上的字變了（例如多了「追加」）、或畫面大小變了才重量。 */
  private plate: { readonly text: string; readonly left: number; readonly bottom: number } | null = null;
  private next() {
    this.sign ??= this.el.closest('.battle')?.querySelector('.foe-next') ?? null;
    // 三排牌時招式名稱會收起來，字沒變但牌子變窄，也要重量。
    const text = (this.sign?.textContent ?? '') + (this.sign?.className ?? '');
    if (this.plate?.text === text) return this.plate;
    // 圖示在牌子的最左邊，整塊靠右對齊，字變多時往左長。
    const plate = this.sign?.querySelector('.big')?.getBoundingClientRect(), { left, top, width } = this.el.getBoundingClientRect(), zoom = width / this.wide || 1;
    // 大畫面時整個介面等比放大，要換回介面自己的像素。
    // 介面收起來、正要滑回來時，牌子不在原位。要算回來之後的位置。
    const away = parseFloat(getComputedStyle(this.sign?.closest('.foe') ?? this.el).translate.split(' ')[1] ?? '0');
    return plate?.width ? this.plate = { text, left: (plate.left - left) / zoom, bottom: (plate.bottom - top) / zoom - away } : { text, left: Infinity, bottom: 0 };
  }
  private sign: Element | null = null;
  /** 隊友的字已經讓開的是哪一次量到的牌子。 */
  private cleared: object | null = null;
  /** 每格呼叫：牌子變寬時，已經寫出來的喊話和隊友字也讓開。 */
  watch() {
    if (!this.own.size && !this.mates.size || !this.plate) return;
    // 同一格裡別的字可能已經先重量過，所以比的是「上次讓開時」的牌子。
    const plate = this.next(), { left, bottom } = plate;
    if (plate === this.cleared) return;
    this.cleared = plate;
    for (const [el, [from, top, to, low]] of [...this.own]) if (el.matches('.shout:not(.lower, .over)') && to > left - 4 && top < bottom + 4) {
      const x = left - 4 - (to - from) / 2;
      el.style.left = x.toFixed(1) + 'px'; this.own.set(el, [from - to + left - 4, top, left - 4, low]);
    }
    for (const [seat, mate] of [...this.mates]) if (mate.box[2] > left - 4 && mate.box[1] < bottom + 4) this.settle(seat, mate);
  }
  /** 玩家操作的是誰。null 是先收起來。 */
  point(at: At | null) {
    const [x, y] = at ? this.stage.screen(...at) : [0, 0], off = !at || y * this.tall < topmost;
    // 場地很矮時頭頂會伸到首領的名字和血條後面，只露出一角會像是名字旁邊多了一個符號，不如不指。
    if (this.here.hidden !== off) this.here.hidden = off;
    if (off) return;
    this.here.style.left = (x * 100).toFixed(2) + '%'; this.here.style.top = (y * 100).toFixed(2) + '%';
  }
  /**
   * 「破月！」：全場最大的字，寫在月亮正下方。x 是月亮的中間，low 是月亮上頭像的下緣，face 是頭像含外框多寬。
   * 場地矮、下面寫不大時，字直接寫在月亮的位置，頭像讓到字的兩邊，傳回兩邊頭像的中心。隊友的字全部收掉，自己的只留不會碰到它的。
   * 三排牌的小手機連橫條底下都放不下，改寫在血條下面、「下一招」的左邊，這段時間橫條和自己的連數讓給它（over）。
   * 寫著的這段時間，後來的連數寫在它左邊，別的字都不把它收掉。box 是整塊占的地方，頭像除外。
   */
  part(text: string, x: number, low: number, face: number): { readonly aside: { readonly left: number; readonly right: number; readonly y: number; /** 右邊緊貼著「下一招」，頭像不能再往旁邊飛。 */ readonly tight: boolean } | null; readonly box: Box } {
    for (const [seat] of [...this.mates]) this.gone(seat);
    const over = this.ground - 2 - this.ceiling < 56 * this.scale, ceiling = over ? barred : this.ceiling, room = this.ground - 2 - low, split = over || room < 64 * this.scale, size = split ? Math.min((over ? 64 : 80) * this.scale, this.ground - 2 - ceiling) : Math.min(66 * this.scale, room);
    const y = split ? ceiling + (this.ground - ceiling - size) / 2 : low, half = lengthOf(text) * size / 2 * .94 + (split ? face + 2 : 0);
    // 左邊留給自己的連數，接著打出來的也放得下。連數放大的那一瞬間不算，只看平常的大小。
    const combo = [...this.own].find(([el]) => el.matches('.combo-pop'))?.[1], edge = .26 * this.wide + (combo ? (combo[2] - combo[0]) / 2 / pop : 66 * this.scale) + 12 * this.scale + half;
    const at = over ? Math.min(x, this.next().left - 6 - half) : Math.min(.9 * this.wide - half, Math.max(x, Math.min(edge, x + 96 * this.scale))), box: Box = [at - half, y, at + half, y + size];
    for (const [el, other] of [...this.own]) if (el.matches('.shout') || el !== this.spare && touching(box, !over && el.matches('.combo-pop') ? [other[0], other[1], edge - half, other[3]] : other, 0)) this.drop(el);
    const el = this.add(`<b class="ol shout${over ? ' over' : ''}" data-tone="moon" style="left:${at.toFixed(1)}px;top:${y.toFixed(1)}px;--size:${size.toFixed(1)}px">${text}</b>`, 1300, () => this.own.delete(el));
    this.claim(el, box);
    return { aside: split ? { left: at - half + face / 2, right: at + half - face / 2, y: y + size / 2, tight: over } : null, box };
  }
  /** 「破月！」還寫著。 */
  private get parted() { return [...this.own.keys()].some(el => el.matches('.shout[data-tone=moon]')); }
  /** 血條、橫條和「下一招」的牌子到哪裡為止。 */
  get ceiling() { return Math.max(88, this.next().bottom) + 4; }
  /** 場上有別的東西（月亮上的頭像）占住一塊，每一種字都讓開。null 是空出來了。 */
  keep(box: Box | null, paths?: readonly Box[]) {
    if (box && paths === this.paths && this.kept?.every((edge, i) => Math.abs(edge - box[i]!) < 1.5)) return;
    this.paths = paths;
    this.kept = box;
    if (box) for (const [seat, mate] of [...this.mates]) if (touching(mate.box, box, 2)) this.settle(seat, mate);
  }
  private kept: Box | null = null;
  /** 破月頭像會飛過的區域，排隊友數字時優先讓出來。 */
  private paths?: readonly Box[];
  /** 大字放大的那一下過了：只留平常大小的地方，旁邊才擠得下別的字。 */
  settled() {
    for (const [el, [left, top, right, bottom]] of this.own) {
      const combo = el.matches('.combo-pop');
      if (!combo && !el.matches('.damage') || el.dataset.calm) continue;
      const x = (left + right) / 2, half = (right - left) / 2 / pop, high = (bottom - top - (combo ? 0 : drift)) / pop, low = combo || el.style.transformOrigin ? bottom : top + drift + high;
      el.dataset.calm = '1'; this.own.set(el, [x - half, low - high, x + half, low]);
    }
  }
  /** sky 是這一波的天象：寫在招式名稱前面，同一行。字變長，留在原位會壓到隊伍的臉，一律寫到「下一招」的牌子下面。 */
  shout(text: string, tone: string, sky?: Sky) {
    // 技能名稱不搶「破月！」的畫面；受傷、首領的招式照樣寫。
    if (tone === 'good' && this.parted) return;
    this.fx.querySelectorAll<HTMLElement>('.shout').forEach(el => this.drop(el));
    const body = sky ? `<span class="omen" data-sky="${sky.tone}">${skyIcon(sky)}${sky.name}</span>${text}` : text, long = lengthOf(text + (sky ? `　${sky.name}　` : '')), half = long * 30 * this.scale * .6 + 8, top = .12 * this.tall, x = Math.min(.56 * this.wide, this.next().left - half - 4);
    // 血條下多了一條進度，招式名稱往下移會壓在玩家身上：改寫在「下一招」的牌子下面、首領那一邊。
    // 月亮上有頭像時也一樣，不然會蓋住頭像。
    if (sky || this.kept || this.lower && tone === 'boss' && x - half < this.lower * this.wide + 46 * this.scale) {
      const { bottom } = this.next(), small = long * 24 * this.scale / 2 + 6, at = Math.min(.9 * this.wide - small, Math.max((sky ? .9 : .72) * this.wide, this.kept ? this.kept[2] + small + 8 : 0)), y = bottom + 6;
      const el = this.add(`<b class="ol shout lower" data-tone="${tone}" style="left:${at.toFixed(1)}px;top:${y.toFixed(1)}px">${body}</b>`, 1500, () => this.own.delete(el));
      this.claim(el, [at - small, y, at + small, y + 30 * this.scale]);
      return;
    }
    const el = this.add(`<b class="ol shout" data-tone="${tone}" style="left:${x.toFixed(1)}px">${body}</b>`, 1500, () => this.own.delete(el));
    this.claim(el, [x - half, top, x + half, top + 48 * this.scale]);
  }
  /** 場上正寫著喊話（墜落、合擊、招式名稱）。場地矮時夥伴的話會蓋在上面，等它收掉再說。 */
  get shouting() { return [...this.own.keys()].some(el => el.matches('.shout')); }
  /** 血條下面有全隊湊顏色的橫條時，玩家站在畫面寬度的幾成；0 是沒有橫條。登場時鏡頭還在動，所以看站位，不看現在的位置。 */
  lower = 0;
  /** 連數下面補一句，例如追擊。 */
  extra(text: string) {
    if (this.parted) return;
    this.fx.querySelectorAll<HTMLElement>('.extra').forEach(el => this.drop(el));
    const el = this.add(`<b class="ol extra">${text}</b>`, 900, () => this.own.delete(el)), half = lengthOf(text) * 15 * pop * this.scale;
    this.claim(el, [.4 * this.wide - half, this.ground - 48 * this.scale, .4 * this.wide + half, this.ground]);
  }
  /** 自己這一下打破幾張封住的牌：寫在連數右邊、手牌的上面，不蓋到牌。depth 是這一下的連數，字越大讓得越開。 */
  thaw({ name }: Casing, count: number, depth: number) { this.beside(count > 1 ? `${name} ×${count}！` : `${name}！`, 'thaw', depth); }
  /** 自己的流沙動了：寫在連數右邊、戰況列的上面，不蓋到牌。 */
  flow(name: string, depth: number) { this.beside(`${name}移動！`, 'thaw flow', depth); }
  private beside(text: string, look: string, depth: number) {
    this.fx.querySelectorAll<HTMLElement>('.extra').forEach(el => this.drop(el));
    const half = lengthOf(text) * 15 * this.scale, beside = .26 * this.wide + ([44, 48, 60, 62, 78, 88, 96, 104][Math.min(8, Math.max(1, depth)) - 1]! + 10) * this.scale + half;
    // 自己的傷害數字先寫了就往連數那邊靠一點，最多靠 22；還碰得到就往上挪一行。
    const box = (x: number, up: number): Box => [x - half - 4, this.ground - (34 + up) * this.scale, x + half + 4, this.ground - up * this.scale], hits = [...this.own].filter(([el]) => el.matches('.damage')).map(([, box]) => box);
    const [x, up] = ([[0, 0], [11, 0], [22, 0], [0, 30]] as const).map(([left, up]) => [beside - left * this.scale, up] as const).find(([x, up]) => !hits.some(hit => touching(box(x, up), hit, 0))) ?? [beside, 0];
    const el = this.add(`<b class="ol extra ${look}" style="left:${x.toFixed(1)}px;margin-bottom:${(up * this.scale).toFixed(1)}px">${text}</b>`, 760, () => this.own.delete(el));
    this.claim(el, box(x, up));
  }
  /** 隊友打破封住的牌：碎冰從她身邊散開。跳得太高時往下讓，不蓋到「下一招」的牌子。 */
  shatter(casing: Casing, order: number, at: At) {
    const [u, v] = this.stage.screen(...at), el = shattered(casing, order), plate = this.next(), x = (u - order * .05) * this.wide;
    el.style.left = x.toFixed(1) + 'px'; el.style.top = Math.min(this.ground - 24, x + 34 > plate.left ? Math.max(v * this.tall, plate.bottom + 32) : v * this.tall).toFixed(1) + 'px';
    this.fx.append(el);
    const timer = window.setTimeout(() => { el.remove(); this.timers.delete(timer); }, shattering + 140);
    this.timers.add(timer);
  }
  /** 玩家自己的連數，一次只有一個。 */
  combo(depth: number) {
    if (this.fx.querySelector('.shout.over')) return;
    this.fx.querySelectorAll<HTMLElement>('.combo-pop, .shout:not([data-tone=moon]), .extra').forEach(el => this.drop(el));
    const el = this.add(`<b class="ol combo-pop" data-heat="${Math.min(depth, 8)}"><i>${depth}</i><small>連${depth >= 3 ? '！' : ''}</small></b>`, depth >= 5 ? 1100 : 820, () => this.own.delete(el)), more = Math.min(3, Math.max(0, depth - 5)), half = (depth >= 5 ? 150 + more * 16 : 110) * this.scale;
    this.claim(el, [.26 * this.wide - half, this.ground - (depth >= 5 ? 130 + more * 14 : 105) * this.scale, .26 * this.wide + half, this.ground]);
  }
  /** 玩家自己的傷害。more 是附加的傷害，前一個數字留著。 */
  damage(points: number, at: At, heat: number, more = false) {
    if (!points) return;
    // 字很大，前一個馬上收掉，不然兩個 13 會看成 113。
    if (!more) for (const [el] of this.own) if (el.matches('.damage.mine')) this.drop(el);
    // 連著打時一個往左一個往右，看得出是新的一下。
    const lane = (this.rows++ % 3 - 1) * 26, size = [26, 31, 40, 44, 58, 61, 64, 68][heat - 1]!;
    this.put(at, String(points).length * size * .66, size, lane, false, place => `<b class="ol damage mine" data-heat="${heat}" style="${place};--size:${size}px">${points}</b>`, 900);
  }
  heal(points: number, at: At) { this.put(at, 60, 26, 0, false, place => `<b class="ol damage heal" style="${place};--size:26px">＋${points}</b>`, 900); }
  /** 首領回血：比隊員的大，顏色跟著牠身上的光。和隊友的字一樣自己找空位，別的數字蓋過來就讓開，不然「8」壓在「＋2」上會看成「−2」。 */
  mend(points: number, at: At, [light, , deep]: readonly string[]) {
    const text = `＋${points}`, id = --this.mends, [u, v] = this.stage.screen(...at), wide = Math.ceil((lengthOf(text) * 40 + 10) * this.scale), tall = Math.ceil(42 * this.scale);
    const el = this.add(`<div class="mate-hit mend-hit" style="width:${wide}px;height:${tall}px;color:${light};--stroke:${deep}"><b class="ol">${text}</b></div>`, 1100, () => { this.mates.delete(id); });
    const mate: Mate = { el, label: text, points, tint: deep!, at, x: u * this.wide - wide / 2, y: v * this.tall - tall / 2, wide, tall, box: [0, 0, 0, 0] };
    this.mates.set(id, mate); this.settle(id, mate);
  }
  /** 首領回血的字用負的編號，和隊友的席位分開。 */
  private mends = 0;
  /** 扣血。by 是裡面有幾血是留著的標記爆開、或月亮砸下來造成的：全部都是就只寫那一塊，不然排在下面。 */
  loss(points: number, at: At, by?: { readonly blast: Blast; readonly burnt: number } | { readonly moon: BossId; readonly burnt: number }) {
    const all = by?.burnt === points;
    return this.put(at, !by ? 60 : 66, !by || all ? 41 : 60, 0, true, place => `<b class="ol loss" style="${place}">${all ? '' : `−${points}`}${!by ? '' : 'moon' in by ? lunarTag(by.moon, by.burnt, false) : blastTag(by.blast, by.burnt, false)}</b>`, 1100);
  }
  /** 隊友拆掉一顆：熄掉的標記從她手邊掉下去。 */
  snuff(blast: Blast, at: At) {
    const [u, v] = this.stage.screen(...at), el = snuffed(blast);
    el.style.left = (u * 100).toFixed(2) + '%'; el.style.top = (v * 100).toFixed(2) + '%';
    this.fx.append(el);
    const timer = window.setTimeout(() => { el.remove(); this.timers.delete(timer); }, snuffing);
    this.timers.add(timer);
  }
  held(at: At) { this.put(at, 36, 41, 0, true, place => `<b class="held" style="${place}">${icon('shield')}</b>`, 1000); }

  /** 隊友這一下：連數和傷害並排成一塊，每個人只留最新的一塊。label 是「3 連」「追擊」「反擊」，沒有就只有數字。 */
  mate(seat: number, label: string | null, points: number, at: At, tint: string) {
    const last = this.mates.get(seat), [u, v] = this.stage.screen(...at), k = this.scale;
    const wide = Math.ceil(((label ? lengthOf(label) * 18 + 4 : 0) + String(points).length * 14.5 + 8) * k), tall = Math.ceil(26 * k);
    if (last) this.gone(seat);
    const el = this.add(`<div class="mate-hit" data-seat="${seat}" style="width:${wide}px;height:${tall}px;--stroke:${tint}">${label ? `<b class="ol">${label}</b>` : ''}${points ? `<b class="ol points">${points}</b>` : ''}</div>`, 900, () => { if (this.mates.get(seat)?.el === el) this.mates.delete(seat); });
    const mate: Mate = { el, label, points, tint, at, x: u * this.wide - wide / 2, y: v * this.tall - tall / 2, wide, tall, box: [0, 0, 0, 0] };
    this.mates.set(seat, mate);
    this.settle(seat, mate, last?.box);
  }
  /** 隊友附加的傷害，加在她那一塊後面。 */
  plus(seat: number, points: number, at: At, tint: string) {
    const last = this.mates.get(seat);
    this.mate(seat, last?.label ?? null, (last?.points ?? 0) + points, last?.at ?? at, tint);
  }
  private gone(seat: number) { const mate = this.mates.get(seat); if (mate) { mate.el.remove(); this.mates.delete(seat); } }

  /** 玩家操作的角色頭在哪裡。隊友的字不蓋住她的臉。 */
  lead: () => At = () => [0, -99, 0];
  private face(): Box { const [u, v] = this.stage.screen(...this.lead()), x = u * this.wide, y = v * this.tall, k = this.scale; return [x - 30 * k, y - 4 * k, x + 34 * k, y + 50 * k]; }

  /** 幫隊友的字找位置：離打中的地方最近、誰都不碰到的空位。盡量留在上一塊的旁邊，不會跳來跳去。 */
  private settle(seat: number, mate: Mate, before?: Box) {
    const { wide, tall, x, y } = mate, k = this.scale, plate = this.next(), taken = [...this.own.values(), ...[...this.mates].filter(([other]) => other !== seat).map(([, { box }]) => box), this.face(), ...this.kept ? [this.kept] : []];
    const free = (box: Box) => !(box[2] > plate.left - 4 && box[1] < plate.bottom + 4) && !taken.some(other => touching(box, other, 2));
    let best: Box | null = null, least = Infinity, crosses = true;
    const [near, high] = mate.from ?? [0, this.kept ? this.ceiling : 0];
    const tops: number[] = [], lowest = this.ground - 2 - tall;
    for (let top = Math.max(.165 * this.tall, high); top <= lowest; top += 5 * k) tops.push(top);
    // 演出要擺的東西，原本想放的高度也試：場地矮時空位可能比一格還窄。
    if (mate.from && y >= high && y <= lowest) tops.push(y);
    for (let left = Math.max(.05 * this.wide, near); left <= .88 * this.wide - wide; left += 8 * k) for (const top of tops) {
      const box: Box = [left, top, left + wide, top + tall];
      // 頭像還會往外飛。窄螢幕若沒有別的位置，仍保留原本放得下的數字。
      const inPath = this.paths?.some(path => touching(box, path, 2)) ?? false;
      if (inPath && !crosses) continue;
      const far = Math.hypot(left - x, (top - y) * 1.4) + (before ? .6 * Math.hypot((before[0] + before[2]) / 2 - left - wide / 2, before[1] - top) : 0);
      if ((inPath !== crosses || far < least) && free(box)) { least = far; best = box; crosses = inPath; }
    }
    // 真的沒有空位就不寫，傷害從血條看得到。
    if (!best) return this.gone(seat);
    mate.box = best;
    mate.el.style.left = best[0].toFixed(1) + 'px'; mate.el.style.top = best[1].toFixed(1) + 'px';
  }
  /** 別的演出要在場上擺一塊（蛛絲帶動的消牌列）：放在離 (x, y) 最近、不碰到別的字的空位，之後被擋到也會自己讓開。放不下、或離得比 reach 遠就不擺，傳回 false。 */
  board(id: string, el: HTMLElement, { x, y, from, reach = Infinity }: { readonly x: number; readonly y: number; readonly from: readonly [left: number, top: number]; readonly reach?: number }): boolean {
    this.unboard(id);
    this.fx.append(el);
    const key = this.boards.get(id) ?? 1000 + this.boards.size, mate: Mate = { el, label: null, points: 0, tint: '', at: [0, 0, 0], x, y, from, wide: el.offsetWidth, tall: el.offsetHeight, box: [0, 0, 0, 0] };
    this.boards.set(id, key); this.mates.set(key, mate);
    this.settle(key, mate);
    if (this.mates.get(key) !== mate) return false;
    if (Math.hypot(mate.box[0] - x, mate.box[1] - y) > reach * this.scale) { this.gone(key); return false; }
    // 隊友的傷害數字讓給它。
    for (const [seat, other] of [...this.mates]) if (seat !== key && touching(other.box, mate.box, 2)) this.settle(seat, other);
    return true;
  }
  unboard(id: string) { const key = this.boards.get(id); if (key !== undefined) this.gone(key); }
  private readonly boards = new Map<string, number>();
  /** 玩家自己還在出招：先替等一下的連數和「追擊」留好位置，擺在場上的東西才不會一下子跳開。 */
  reserve(on: boolean) {
    if (on === this.own.has(this.spare)) return;
    if (on) this.claim(this.spare, [.26 * this.wide - 110 * this.scale, this.ground - 105 * this.scale, Math.max(.26 * this.wide + 110 * this.scale, .4 * this.wide + 77 * this.scale), this.ground]); else this.own.delete(this.spare);
  }
  private readonly spare = document.createElement('i');
  /** 有人倒下：誰倒下了一直寫著，倒下的人頭上掛牌子，直到再試一次。at 是跪下之後頭上的位置。 */
  lost(who: string, places: readonly At[]) {
    this.el.classList.add('lost');
    this.fx.querySelectorAll<HTMLElement>('.shout').forEach(el => this.drop(el));
    const half = lengthOf(who) * 17 * this.scale + 8, x = Math.min(.5 * this.wide, this.next().left - half - 10);
    const line = html(`<b class="ol fallen" style="left:${(x / this.wide * 100).toFixed(2)}%"></b>`);
    // 連線時裡面有玩家自己打的名字，只當文字放進去。
    line.textContent = who;
    this.fx.append(line);
    for (const at of places) { const [u, v] = this.stage.screen(...at); this.fx.append(html(`<b class="kneel" style="left:${(u * 100).toFixed(2)}%;top:${(v * 100).toFixed(2)}%">倒下</b>`)); }
  }
  /** 全隊合擊：字和數字一起寫在首領身上，在「下一招」的牌子下面、手牌上面。擠不下就縮小，不會往隊伍那邊移。 */
  joint(label: string, points: number, at: At) {
    const [u, v] = this.stage.screen(...at), { bottom } = this.next(), k = this.scale, floor = this.ground - 4, high = Math.min(62 * k, (floor - bottom - 6) / 1.18), size = high / k, wide = (lengthOf(label) * .5 + String(points).length * .66) * high + 8;
    const x = Math.min(.9 * this.wide - wide / 2, Math.max(.6 * this.wide + wide / 2, u * this.wide)), top = Math.min(floor - high, Math.max(bottom + 4 + high * .16, v * this.tall - high / 2));
    const el = this.add(`<b class="ol joint" style="left:${x.toFixed(1)}px;top:${top.toFixed(1)}px;--size:${size.toFixed(1)}px"><small>${label}</small>${points}</b>`, 1000, () => this.own.delete(el));
    this.claim(el, [x - wide / 2, top - high * .16, x + wide / 2, top + high]);
  }
  /** 打到首領的字全部收掉，喊的那一句留著。 */
  sweep() { for (const [seat] of [...this.mates]) this.gone(seat); this.fx.querySelectorAll<HTMLElement>('.damage, .combo-pop, .extra').forEach(el => this.drop(el)); }
  /** 最後一擊：只留下連數，其他的字收掉。 */
  last() { for (const el of [...this.fx.children]) if (!el.matches('.combo-pop')) this.drop(el as HTMLElement); this.mates.clear(); }
  /** 新的一波開始，上一波的字全部收掉。 */
  clear() { this.el.classList.remove('lost'); this.fx.replaceChildren(); this.own.clear(); this.mates.clear(); this.plate = null; }
  dispose() { for (const timer of this.timers) clearTimeout(timer); this.timers.clear(); }

  /**
   * 玩家自己的字：一定放在原位，隊友的字讓開。跳得再高也不會跑到血條上面，或壓到「下一招」和右邊的按鈕。
   * wide、tall 是字的大小（像素，放大前），shift 是往旁邊挪多少，rise 是字放在那一點上面，不是正中間。
   */
  private put(at: At, wide: number, tall: number, shift: number, rise: boolean, make: (place: string) => string, life: number): HTMLElement {
    const [u, v] = this.stage.screen(...at), { scale: k } = this, plate = this.next(), half = wide * k * pop / 2, high = tall * k;
    let x = Math.min(.86, Math.max(.05, u)) * this.wide + shift * k;
    const middle = v * this.tall - (rise ? high / 2 : 0);
    let top = Math.max(.27 * this.tall, middle - high / 2);
    if (x + half > plate.left) top = Math.max(top, plate.bottom + 4 + drift);
    // 字從上緣往下彈大，再往上飄一點。整段會碰到的地方都算進來。
    // 太靠近手牌時改成往上彈，不蓋到牌。
    top = Math.min(top, this.ground - high - 2);
    const upward = (top: number) => top + high * pop > this.ground, box = (top: number): Box => upward(top) ? [x - half - 3, top - high * (pop - 1) - drift, x + half + 3, top + high] : [x - half - 3, top - drift, x + half + 3, top + high * pop];
    // 附加的傷害排在前一個數字下面。
    for (const [el, other] of this.own) if (el !== this.spare && touching(box(top), other, 0) && !rise) top = Math.min(this.ground - high, other[1] + drift + (other[3] - other[1] - drift) / pop + 6);
    // 招式牌和手牌之間擠不下時，往左移到招式牌外面。
    if (box(top)[2] > plate.left - 4 && box(top)[1] < plate.bottom + 2) x = plate.left - 7 - half;
    // 傷害不壓在玩家臉上，往下讓到胸口以下。
    const face = this.face();
    if (!rise && touching([x - half / pop, top, x + half / pop, top + high], face, 0)) top = Math.min(this.ground - high - 2, Math.max(top, face[3]));
    // 也不壓在月亮的頭像上：往下讓，下面放不下就寫在右邊、首領身上，不壓到玩家的臉。
    if (!rise && this.kept && touching([x - half / pop, top, x + half / pop, top + high], this.kept, 2)) { const below = this.kept[3] + 4; if (below + high <= this.ground - 2) top = below; else { x = Math.min(.86 * this.wide, this.kept[2] + 4 + half / pop); top = Math.max(top, plate.bottom + 4); if (touching([x - half / pop, top, x + half / pop, top + high], face, 0)) top = Math.min(this.ground - high - 2, Math.max(top, face[3])); } }
    const origin = upward(top) ? ';transform-origin:50% 100%' : '';
    const el = this.add(make(`left:${x.toFixed(1)}px;top:${top.toFixed(1)}px${origin}`), life, () => this.own.delete(el));
    this.claim(el, box(top));
    return el;
  }
  /** 占住一塊地方，擋到的隊友字馬上換位置。 */
  private claim(el: HTMLElement, box: Box) {
    this.own.set(el, box);
    for (const [seat, mate] of [...this.mates]) if (touching(mate.box, box, 2)) this.settle(seat, mate);
  }
  /** 玩家自己的字各占哪裡，隊友的不能碰。 */
  private readonly own = new Map<HTMLElement, Box>();
  /** 每位隊友最新的那一塊。 */
  private readonly mates = new Map<number, Mate>();
  private drop(el: HTMLElement) { el.remove(); this.own.delete(el); }
  private add(source: string, life: number, done?: () => void) {
    const el = html(source);
    this.fx.append(el);
    const timer = window.setTimeout(() => { el.remove(); done?.(); this.timers.delete(timer); }, life);
    this.timers.add(timer);
    return el;
  }
}
