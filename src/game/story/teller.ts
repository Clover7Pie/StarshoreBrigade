// 一段劇情演到哪裡。只有規則，不碰畫面：點一下整句出來，再點一下換下一句。
import type { Mood } from '../portrait/types';
import type { Line, Script } from './types';

/** 每個字幾毫秒，約每秒 28 字。 */
export const letterMs = 36;
/** 標點後面的停頓。 */
const rests: Readonly<Record<string, number>> = { '，': 110, '、': 80, '。': 190, '！': 170, '？': 190, '…': 90, '：': 110, '—': 60 };
/** 自動播放時，整句出來後等多久才換下一句。 */
export const restMs = (text: string) => 900 + 65 * text.length;
/** 整句跑完要多久。 */
export const typeMs = (text: string) => [...text].reduce((sum, letter) => sum + letterMs + (rests[letter] ?? 0), 0);

/** typing 字正在跑、waiting 整句出來了、recap 略過後的前情、done 結束。 */
export type Phase = 'typing' | 'waiting' | 'recap' | 'done';

export class Teller {
  phase: Phase = 'typing';
  index: number;
  /** 已經出現幾個字。 */
  shown = 0;
  /** 自動播放。 */
  auto = false;
  skipped = false;
  private spent = 0;

  /** calm：不逐字，直接整句。start 是從第幾句開始（0 起算）。 */
  constructor(readonly script: Script, private readonly calm = false, start = 0) {
    this.index = Math.min(script.lines.length - 1, Math.max(0, Math.trunc(start) || 0));
    this.open();
  }

  get line(): Line { return this.script.lines[this.index]!; }
  private get letters() { return [...this.line.text]; }

  /** 點一下，或按 Enter、空白鍵。 */
  tap() {
    if (this.phase === 'typing') this.finish();
    else if (this.phase === 'waiting') this.next();
    else if (this.phase === 'recap') this.phase = 'done';
  }
  /** 略過整段，先看一句前情。前情出現後再按一次就結束。 */
  skip() {
    if (this.phase === 'recap') { this.phase = 'done'; return; }
    if (this.phase === 'done') return;
    this.skipped = true;
    this.phase = 'recap';
  }

  advance(ms: number) {
    this.spent += ms;
    if (this.phase === 'typing') {
      const { letters } = this;
      while (this.shown < letters.length) {
        const cost = letterMs + (this.shown ? rests[letters[this.shown - 1]!] ?? 0 : 0);
        if (this.spent < cost) return;
        this.spent -= cost;
        this.shown++;
      }
      this.finish();
    } else if (this.phase === 'waiting' && this.auto && this.spent >= restMs(this.line.text) + (this.line.hold ?? 0) * 1000) this.next();
  }

  private open() { this.shown = 0; this.spent = 0; this.phase = 'typing'; if (this.calm) this.finish(); }
  private finish() { this.shown = this.letters.length; this.spent = 0; this.phase = 'waiting'; }
  private next() {
    if (this.index + 1 >= this.script.lines.length) { this.phase = 'done'; return; }
    this.index++;
    this.open();
  }
}

/** 演到第幾句時，畫面上有誰、什麼表情、哪張劇情圖、什麼天色（沒指定是 null）。從頭推算，所以直接跳到中間也對。 */
export interface Tableau { readonly picture: string | null; readonly close?: true; readonly sky: number | null; readonly speaker: string | null; readonly cast: ReadonlyMap<string, { readonly side: 'left' | 'right'; readonly mood: Mood }> }
export function tableau(script: Script, index: number): Tableau {
  let picture: string | null = null, close = false, sky = script.place.phase ?? null;
  const cast = new Map<string, { side: 'left' | 'right'; mood: Mood }>();
  for (const line of script.lines.slice(0, index + 1)) {
    if (line.picture !== undefined) { picture = line.picture; close = false; }
    if (line.close !== undefined) close = line.close;
    if (line.sky !== undefined) sky = line.sky;
    if (line.who) {
      const side = script.sides[line.who] ?? 'left';
      // 一邊只站一個人，後來的換掉前一個。
      for (const [id, one] of cast) if (id !== line.who && one.side === side) cast.delete(id);
      cast.set(line.who, { side, mood: line.face ?? cast.get(line.who)?.mood ?? 'normal' });
    }
    for (const [id, mood] of Object.entries(line.react ?? {})) if (cast.has(id)) cast.set(id, { ...cast.get(id)!, mood });
  }
  return { picture, ...close ? { close } : {}, sky, speaker: script.lines[index]?.who ?? null, cast };
}

/** 這句話有多寬，以一個全形字為 1。 */
export const widthOf = (text: string) => [...text].reduce((sum, letter) => sum + (letter.charCodeAt(0) < 0x250 ? .58 : 1), 0);
/** 844×390 的對話框一行放得下幾個字，見 story.css。 */
export const lineWidth = 32;
