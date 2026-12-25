import { html } from '../ui/dom';
import { type Box, grow, handArea, join, type Keep, merge, placeBubble, type Point, pose, reach, type Reach, tipOn } from './aim';
import { fingerArt, fingerTip } from './finger';
import './guide.css';
import { headArt } from './head';
import type { Line } from './lessons';

type Found = Element | null | undefined;
/** 一句引導。元素每一格重新找、重新量，牌重排、轉向、放大縮小都跟得上。 */
export interface Cue {
  readonly line: Line;
  /** 手指要指的。gesture 是 pair 時有兩個。找不到就先不顯示手指。 */
  targets(): readonly Found[];
  /** 除了目標，還要保持明亮的。 */
  clear?(): readonly Found[];
  /** 不能蓋到的，以及多不能蓋。 */
  keep?(): readonly (readonly [Found, number])[];
  /** 框比目標大多少。旁邊很擠的用小一點。 */
  readonly margin?: number;
  /** 手固定從哪一邊伸過來，單位向量。沒有就自己挑最不擋的。 */
  from?(): Point | null;
  /** 指尖按在多靠邊，0 是正中央、1 是邊上。目標裡都是字的靠邊按。 */
  readonly depth?: number;
  /** 這一帶別放對話，比例相對於整個畫面。 */
  readonly away?: Box;
}
export interface GuideOptions {
  /** 減少動態：手指不晃，改成亮框。每格都問，中途改設定也跟得上。 */
  calm(): boolean;
  readonly textures: 'full' | 'small';
  skip(): void;
}

/** 指尖離目標多遠再按下去（介面像素）。 */
const lift = 13;
const scale = 46 / 70;
/** 切角的框，和手牌同一種造型。 */
const outline = ({ x, y, w, h }: Box, cut = 7) => `M${x + cut} ${y}H${x + w - cut}L${x + w} ${y + cut}V${y + h - cut}L${x + w - cut} ${y + h}H${x + cut}L${x} ${y + h - cut}V${y + cut}Z`;
const round = (box: Box): Box => ({ x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) });
/** 差超過 3 像素才算移動，框自己一縮一放不算。 */
const moved = (from: readonly Box[], to: readonly Box[]) => from.length !== to.length || from.some((box, i) => (['x', 'y', 'w', 'h'] as const).some(side => Math.abs(box[side] - to[i]![side]) > 3));

/**
 * 引導元件：一隻手指、一句話，周圍微暗。放在戰鬥畫面的最後面，`show` 換一句，每格呼叫 `step`。
 * 除了「略過」以外不收任何點擊。
 */
export class Guide {
  readonly el = html(`<div class="coach" hidden><svg class="coach-dim" aria-hidden="true"><path class="shade"/><path class="edge"/><path class="rim"/></svg>
    <div class="coach-finger" aria-hidden="true"><svg class="coach-ring" viewBox="-22 -22 44 44"><circle r="8"/></svg>${fingerArt}</div>
    <div class="coach-say"><span class="coach-face"></span><p class="note"></p><button class="plate coach-skip" aria-label="略過教學">略過</button></div></div>`);
  /** 讀屏用。畫面上那一句藏起來時也要在，換字才會唸。 */
  readonly voice = html('<p class="sr" role="status"></p>');
  private readonly part = <T extends Element = HTMLElement>(name: string) => this.el.querySelector<T>('.coach-' + name)!;
  private readonly finger = this.part('finger');
  private readonly hand = this.part<SVGElement>('hand');
  private readonly ring = this.part<SVGElement>('ring');
  private readonly say = this.part('say');
  private readonly words = this.el.querySelector<HTMLElement>('.note')!;
  private readonly skipper = this.part<HTMLButtonElement>('skip');
  private cue: Cue | null = null;
  private clock = 0;
  private side: Point | null = null;
  private drawn = '';
  private placed = '';
  private spot: Point | null = null;
  /** 手和對話是對著哪裡挑的位置：整個畫面、每個目標、每樣不能蓋的。 */
  private anchor: readonly Box[] = [];

  constructor(private readonly options: GuideOptions) { this.skipper.onclick = () => options.skip(); }

  get showing() { return !this.el.hidden; }
  /** 換一句。同一句重複呼叫不會重來。 */
  show(cue: Cue | null) {
    if (cue === this.cue) return;
    this.cue = cue;
    this.clock = 0; this.side = this.spot = null; this.drawn = this.placed = '';
    this.el.hidden = !cue;
    this.voice.textContent = cue?.line.say ?? '';
    if (!cue) return;
    const { who, mood, say, dim, gesture } = cue.line;
    this.words.textContent = say;
    const face = this.part('face');
    face.innerHTML = headArt(who, mood, this.options.textures);
    face.style.setProperty('--tint', `var(--${who === 'homura' ? 'fire' : 'thunder'})`);
    face.style.setProperty('--tint-lo', `var(--${who === 'homura' ? 'fire' : 'thunder'}-lo)`);
    this.skipper.hidden = !dim;
    this.finger.hidden = gesture === 'none';
    this.say.classList.remove('pop');
    void this.say.offsetWidth;
    this.say.classList.add('pop');
    this.step(0);
  }

  /** 過了 gap 毫秒。位置都在這裡重新量。 */
  step(gap: number) {
    const { cue, el } = this;
    if (!cue || !el.isConnected) return;
    this.clock += gap;
    const calm = this.options.calm(), base = el.getBoundingClientRect(), unit = base.width / el.offsetWidth || 1;
    el.classList.toggle('calm', calm);
    const measure = (found: Found): Box | null => {
      if (!found?.isConnected) return null;
      const box = found.getBoundingClientRect();
      return box.width && box.height ? { x: (box.left - base.left) / unit, y: (box.top - base.top) / unit, w: box.width / unit, h: box.height / unit } : null;
    };
    const boxes = (list: readonly Found[] = []) => list.map(measure).filter(box => box !== null);
    const room = { x: 0, y: 0, w: el.offsetWidth, h: el.offsetHeight }, { gesture, dim } = cue.line;
    // 圓章的名字掛在下緣外面，一起框進來才不會被切到。
    const targets = cue.targets().flatMap(found => { const box = measure(found), name = measure(found?.querySelector(':scope > .name')); return box ? [name ? join(box, name) : box] : []; });
    this.drawShade(room, targets, dim ? boxes(cue.clear?.()) : null);
    const keeps = (cue.keep?.() ?? []).flatMap(([found, weight]) => { const box = measure(found); return box ? [{ ...box, weight }] : []; });
    // 轉大小、牌重排時，牌會一張一張滑到位。還在動就一直重挑，全部停下來才算數，不會留著半路上選的方向。
    const scene = [room, ...targets, ...keeps];
    if (moved(this.anchor, scene)) { this.anchor = scene; this.side = this.spot = null; }
    const hand = gesture === 'none' || !targets.length ? null : this.drawFinger(room, targets, keeps, calm);
    this.finger.style.visibility = hand ? '' : 'hidden';
    this.drawWords(room, targets, keeps, hand);
  }

  /** clear 是 null 時不變暗，只畫框。 */
  private drawShade(room: Box, targets: readonly Box[], clear: readonly Box[] | null) {
    const { margin = 5 } = this.cue!, rims = targets.map(box => outline(round(grow(box, margin)))).join('');
    const holes = clear && merge([...targets.map(box => grow(box, margin)), ...clear.map(box => grow(box, 9))].map(round)).map(box => outline(box)).join('');
    const key = [room.w, room.h, rims, holes].join('/');
    if (key === this.drawn) return;
    this.drawn = key;
    this.el.querySelector('.shade')!.setAttribute('d', holes === null ? '' : `M0 0H${room.w}V${room.h}H0Z${holes}`);
    for (const name of ['.edge', '.rim']) this.el.querySelector(name)!.setAttribute('d', rims);
  }

  private drawFinger(room: Box, targets: readonly Box[], keeps: readonly Keep[], calm: boolean): Reach[] {
    const { gesture } = this.cue!.line, spots = gesture === 'pair' ? targets.slice(0, 2) : targets.slice(0, 1);
    // 兩張牌用同一個方向伸手，選兩邊加起來最不擋的。
    const avoid = [...keeps, ...targets.map(box => ({ ...box, weight: 1.2 }))];
    const fixed = this.cue!.from?.(), first = fixed ? { side: fixed, tip: tipOn(spots[0]!, fixed, gesture, this.cue!.depth), cost: 0 } : reach(spots[0]!, gesture, room, avoid, this.side, this.cue!.depth), second = spots[1] && reach(spots[1], gesture, room, avoid, first.side, this.cue!.depth);
    this.side = first.side;
    const { press, at, alpha } = pose(gesture, this.clock, calm), from = first.tip, to = second?.tip ?? from, { side } = first;
    // 換牌時手抬起來、走一點弧線，看得出是移過去再點，不是拖著牌。
    const up = (1 - press) * lift + Math.sin(at * Math.PI) * 10, turn = second ? { x: first.side.x + (second.side.x - first.side.x) * at, y: first.side.y + (second.side.y - first.side.y) * at } : side;
    const x = from.x + (to.x - from.x) * at + turn.x * up, y = from.y + (to.y - from.y) * at + turn.y * up;
    this.finger.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    this.finger.style.opacity = alpha.toFixed(2);
    this.hand.style.cssText = `left:${-fingerTip.x * scale}px;top:${-fingerTip.y * scale}px;transform-origin:${fingerTip.x * scale}px ${fingerTip.y * scale}px;transform:rotate(${Math.atan2(-turn.x, turn.y).toFixed(3)}rad) scale(${(1 - press * .08).toFixed(3)})`;
    this.ring.style.cssText = gesture === 'point' || calm ? 'display:none' : `opacity:${(press * .95).toFixed(2)};transform:scale(${(1.9 - press * .8).toFixed(2)})`;
    return second ? [first, second] : [first];
  }

  private drawWords(room: Box, targets: readonly Box[], keeps: readonly Keep[], hands: readonly Reach[] | null) {
    const key = JSON.stringify([room, targets.map(round), keeps.map(round), hands?.map(hand => hand.side), this.cue!.line.say]);
    if (key === this.placed) return;
    this.placed = key;
    const { away } = this.cue!, last = targets.at(-1) ?? targets[0], near = last ? { x: last.x + last.w / 2, y: last.y + last.h / 2 } : { x: room.w / 2, y: room.h / 2 };
    const spot = this.spot = placeBubble({ w: this.say.offsetWidth, h: this.say.offsetHeight, button: this.skipper.offsetWidth }, near, { x: 14, y: 10, w: room.w - 28, h: room.h - 20 }, [
      ...keeps, ...targets.map(box => ({ ...grow(box, 6), weight: 12 })), ...(hands ?? []).flatMap(hand => handArea(hand, 40)),
      ...away ? [{ x: away.x * room.w, y: away.y * room.h, w: away.w * room.w, h: away.h * room.h, weight: 1.5 }] : [],
    ], this.spot);
    this.say.style.translate = `${spot.x.toFixed(1)}px ${spot.y.toFixed(1)}px`;
  }
}
