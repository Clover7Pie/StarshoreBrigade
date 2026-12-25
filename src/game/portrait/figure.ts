// 立繪怎麼動：呼吸、頭髮擺動、眨眼、換表情、說話時的明暗。只有數字，不碰畫面，所以可以直接測。
import type { Mood, Person, Spot, Strand } from './types';

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const turn = Math.PI * 2;

/** 吸氣快、吐氣慢，吐完停一下。t 是一次呼吸裡的進度 0～1。 */
export function breathe(t: number): number {
  const at = t - Math.floor(t);
  return at < .4 ? smooth(0, .4, at) : 1 - smooth(.44, .94, at);
}

/** 閉 70 毫秒、停 50、開 110。回傳 0 睜開～1 閉上。 */
export const blinkMs = 230;
export const blink = (ms: number) => ms < 0 || ms > blinkMs ? 0 : ms < 70 ? smooth(0, 70, ms) : ms < 120 ? 1 : 1 - smooth(120, blinkMs, ms);

/** 換表情的淡接。 */
export const fadeMs = 120;
/** 開口和安靜之間的明暗、大小轉換。 */
export const turnMs = 280;

/** 每個頂點受哪一束帶動、在那一束的多遠，先算好就不必每格重找。 */
interface Pull { readonly strand: Strand; readonly weight: number; readonly along: number; readonly nx: number; readonly ny: number }

export function pullOf(strand: Strand, x: number, y: number): Pull | null {
  const { path, wide } = strand, spans = path.slice(1).map((to, i) => Math.hypot(to[0] - path[i]![0], to[1] - path[i]![1])), total = spans.reduce((a, b) => a + b, 0);
  let best = Infinity, along = 0, nx = 0, ny = 0, done = 0;
  spans.forEach((span, i) => {
    const [ax, ay] = path[i]!, [bx, by] = path[i + 1]!, dx = (bx - ax) / span, dy = (by - ay) / span;
    const k = Math.min(span, Math.max(0, (x - ax) * dx + (y - ay) * dy)), far = Math.hypot(x - ax - dx * k, y - ay - dy * k);
    if (far < best) { best = far; along = (done + k) / total; nx = -dy; ny = dx; }
    done += span;
  });
  const weight = 1 - smooth(wide * .45, wide, best);
  return weight > .001 && along > 0 ? { strand, weight, along, nx, ny } : null;
}

/** 立繪上的一個點，知道自己會被什麼帶動。 */
export interface Joint { readonly x: number; readonly y: number; readonly pulls: readonly Pull[] }

export interface FigureOptions { readonly calm?: boolean; /** 眨眼的節奏從哪裡開始，兩個人給不同的數字才不會一起眨。 */ readonly seed?: number }

export class Figure {
  now = 0;
  private from: Mood = 'normal';
  private to: Mood = 'normal';
  private changed = -Infinity;
  private talking = false;
  private bright = 0;
  private moving = false;
  private voice = 0;
  private nudged = -Infinity;
  private next: number;
  private closing = -Infinity;
  private again = false;
  private dice: number;

  constructor(readonly person: Person, private readonly options: FigureOptions = {}) {
    this.dice = (options.seed ?? 1) * 7919 + 17;
    this.next = this.wait();
  }

  /** 簡化演出：不呼吸也不眨眼，只留換表情和明暗。 */
  get calm() { return this.options.calm ?? false; }

  /** 現在的表情。 */
  get mood() { return this.to; }
  /** 換表情：從前一個淡過去。instant 是還沒露面時直接換。 */
  feel(mood: Mood, instant = false) {
    if (mood === this.to) return;
    // 上一次還沒換完就又換：從比較明顯的那一個開始。
    this.from = this.blend < .5 ? this.from : this.to;
    this.to = mood;
    this.changed = instant ? -Infinity : this.now;
    if (!instant) this.nudged = this.now;
  }
  /** 淡接：從 from 到 to 走了多少。 */
  get blend() { return clamp((this.now - this.changed) / fadeMs); }
  get faces(): { readonly from: Mood; readonly to: Mood; readonly mix: number } { return { from: this.from, to: this.to, mix: smooth(0, 1, this.blend) }; }

  /** 輪到誰說話。說話的人亮、靠前。 */
  speak(on: boolean, instant = false) {
    if (on && !this.talking && !instant) this.nudged = this.now;
    this.talking = on;
    if (instant) this.bright = on ? 1 : 0;
  }
  /** 字正在跑的時候跟著語氣點頭，整句出來就停。 */
  chat(on: boolean) { this.moving = on; }
  get speaking() { return this.talking; }
  /** 0 在旁邊聽～1 正在說。 */
  get light() { return smooth(0, 1, this.bright); }
  /** 0 睜開～1 閉上。 */
  get shut() { return this.calm ? 0 : blink(this.now - this.closing); }

  advance(ms: number) {
    this.now += ms;
    this.bright = clamp(this.bright + (this.talking ? ms : -ms) / turnMs);
    this.voice = clamp(this.voice + (this.moving ? ms : -ms) / 220);
    while (this.now >= this.next) {
      this.closing = this.next;
      // 偶爾連眨兩下。
      this.again = !this.again && this.roll() < .22;
      this.next += this.again ? blinkMs + 60 : this.wait();
    }
  }

  /** 先算好這個點會被哪些頭髮和布帶動。part 是零件的代號。 */
  joint(x: number, y: number, part?: string): Joint {
    return { x, y, pulls: this.person.strands.filter(strand => strand.part === part).map(strand => pullOf(strand, x, y)).filter(pull => pull !== null) };
  }

  /** 這個點現在在哪裡，寫進 out。 */
  place({ x, y, pulls }: Joint, out: { x: number; y: number }) {
    out.x = x; out.y = y;
    if (this.calm) return;
    const { person, now } = this, t = now / 1000;
    this.body(x, y, t, out);
    for (const { strand, weight, along, nx, ny } of pulls) {
      const reach = along ** 1.6 * weight, period = strand.period ?? 2.6, phase = turn * (t / period - along * .32) + strand.path[0]![0];
      // 平常隨風擺；身體動了，末端晚一點才跟上。
      const wave = Math.sin(phase) + .35 * Math.sin(phase * 1.73 + 1.1), pushed = this.kick(now - along * 160) * 1.6;
      const lag = (breathe(t / person.breath - along * .13) - breathe(t / person.breath)) * -7;
      out.x += reach * nx * strand.swing * (wave * .75 + pushed);
      out.y += reach * (ny * strand.swing * (wave * .75 + pushed) + lag);
    }
  }

  private body(x: number, y: number, t: number, out: { x: number; y: number }) {
    const { person } = this, { neck, chest, waist, shoulder, chin } = person, beat = t / person.breath;
    const air = breathe(beat), late = breathe(beat - .09), up = smooth(waist, shoulder, y), head = smooth(shoulder, chin, y);
    // 胸口和肩膀先起來，頭晚一點、少一點。
    out.y -= up * (air * 11 * (1 - head) + late * 8 * head);
    out.x += up * (1 - head) * (x - chest[0]) * .012 * air;
    const dx = x - chest[0], dy = y - chest[1], near = Math.exp(-(dx * dx + dy * dy) / 45000);
    out.x += dx * .024 * air * near; out.y += dy * .012 * air * near;
    // 重心慢慢晃，腰以下幾乎不動。
    out.x += up * (3 + 3 * head) * Math.sin(turn * t / 7.3 + neck[0]);
    // 頭：慢慢歪一點點；說話時跟著語氣點頭；換表情或開口時頓一下。
    const nod = this.voice * (Math.sin(t * 11.3) * .5 + Math.sin(t * 6.9 + 1) * .5), jolt = this.kick(this.now);
    const angle = head * (.0085 * Math.sin(turn * t / 5.9 + 1) + .004 * (late - .5) + .0035 * nod + .012 * jolt), hx = x - neck[0], hy = y - neck[1];
    out.x += -hy * angle; out.y += hx * angle + head * (nod * 1.4 - jolt * 5);
  }

  /** 剛開口或換表情時的一下彈動，很快停下來。 */
  private kick(now: number) {
    const s = (now - this.nudged) / 1000;
    return s <= 0 || s > 1.4 ? 0 : Math.exp(-5.5 * s) * Math.sin(12 * s);
  }
  private wait() { return 2200 + this.roll() * 3000; }
  private roll() { this.dice = (this.dice * 1103515245 + 12345) % 2147483648; return this.dice / 2147483648; }
}

/** 立繪擺在畫面上：頭頂和對話框上緣固定，人就一定露出同樣多、下緣一定藏在框後面。 */
export function frame(person: Person, side: 'left' | 'right', view: { readonly width: number; readonly height: number; readonly unit: number; /** 對話框上緣。 */ readonly floor: number; /** 頭頂離畫面上緣多遠。 */ readonly top?: number }, art: Spot) {
  const { unit, floor, width } = view, top = view.top ?? 6 * unit;
  const scale = Math.min(.5 * unit, (floor - top) / (person.show - person.top)), clip = .235;
  // 太小會讓立繪下緣露出來。
  const safe = Math.max(scale, (floor + 30 * unit - top) / (art[1] - person.top - 40));
  return { scale: safe, x: width * (side === 'left' ? clip : 1 - clip), y: top - person.top * safe, flip: side === 'left' ? 1 : -1 };
}
