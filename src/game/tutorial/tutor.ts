import { basics, type Beat, type Lesson, lessons } from './lessons';

/** 現在的戰況，只留教學要看的。牌用代號，不用位置。 */
export interface Sight {
  readonly wave: number;
  /** 輪到玩家，沒有招式正在播。 */
  readonly free: boolean;
  /** 還有牌可以配。 */
  readonly canPair: boolean;
  /** 這一波還能配幾對。 */
  readonly left: number;
  /** 最好的一對。還沒算完或沒有是 null。 */
  readonly best: readonly [number, number] | null;
  /** 玩家選起來的牌，和配它最好的那張。 */
  readonly pick: number | null;
  readonly partner: number | null;
  /** 還有幾張在框外。 */
  readonly outside: number;
  readonly skill: boolean;
  readonly ward: boolean;
  /** 誰在等援護。同時有人時自己優先。 */
  readonly needy: 'me' | 'homura' | 'other' | null;
  /** 正在幫忙選牌。 */
  readonly rescuing: boolean;
}

/** 戰鬥裡發生的事。 */
export type Deed =
  | { readonly kind: 'wave' | 'switch' | 'end' | 'evolve' | 'skill' | 'ward' | 'aid' }
  /** 配了一對。 */
  | { readonly kind: 'pair' }
  /** 牌合攏後又接著消。 */
  | { readonly kind: 'merge' }
  /** 自己的一招播完。 */
  | { readonly kind: 'rest'; readonly chain: number; readonly safe: boolean };

/** 連消那一句至少留多久才讀得完（毫秒）。 */
const readTime = 1800;
/** 出現多久之後才點得掉（毫秒）。 */
const tapAfter = 500;
/** 只是提醒、不必做事的，最多留多久。援護和戰鬥畫面給玩家決定的時間一樣長。 */
const glance = 4500, askTime = 8000;
/** 護符多守的張數。超過這個數，用了也擋不住，就不教。 */
const wardRoom = 3;
/** 基本課跨過幾波還沒做到就算了，不一直唸。 */
const patience = 2;

const isBasic = (lesson: Lesson) => (basics as readonly string[]).includes(lesson);
export const lessonOf = (beat: Beat): Lesson => beat === 'aid-other' || beat === 'aid-me' || beat === 'aid-cut' ? 'aid' : beat;

/**
 * 教學的進度。只看戰況和玩家做過的事，回答現在該顯示哪一句，不碰畫面、不擋操作。
 * 做到後面的事，前面還沒教的就不教了；教過的記下來，不會再出現。
 */
export class Tutor {
  private readonly known: Set<Lesson>;
  private now: Beat | null = null;
  /** 這一句已經顯示多久。 */
  private age = 0;
  /** 正在演合攏連消，或剛演完還讓人讀。 */
  private merging = false;
  private evolved = false;
  /** 這一波顯示過、還沒做到的課。 */
  private readonly tried = new Set<Lesson>();
  private readonly waves = new Map<Lesson, number>();

  /** seen 是已經教過的。每學會一課就呼叫 learned，由呼叫端寫進存檔。 */
  constructor(seen: Iterable<Lesson>, private readonly learned: (lessons: readonly Lesson[]) => void = () => {}) { this.known = new Set(seen); }

  knows(lesson: Lesson) { return this.known.has(lesson); }
  get finished() { return this.known.size === lessons.length; }

  private learn(...found: Lesson[]) {
    const fresh = found.filter(lesson => !this.known.has(lesson));
    if (!fresh.length) return;
    for (const lesson of fresh) this.known.add(lesson);
    this.learned(fresh);
  }

  /** 全部不教了。 */
  skip() { this.merging = false; this.now = null; this.learn(...lessons); }

  note(deed: Deed) {
    switch (deed.kind) {
      case 'pair': this.learn('pick', 'count', ...this.now === 'evolve' ? ['evolve' as const] : []); break;
      case 'merge': if (!this.known.has('chain')) this.merging = true; break;
      case 'rest':
        if (deed.chain >= 2) this.learn('pick', 'count', 'chain');
        if (deed.safe) this.learn(...basics);
        break;
      case 'skill': this.learn('charge'); break;
      case 'ward': this.learn('ward'); break;
      case 'aid': this.learn('aid'); break;
      case 'evolve': this.evolved = true; break;
      case 'end': this.closeWave(); break;
      case 'wave': case 'switch': this.merging = false; break;
    }
  }

  // 遇到才教的，這一波說過就算教過；基本課多給一波機會。
  private closeWave() {
    for (const lesson of this.tried) {
      const count = (this.waves.get(lesson) ?? 0) + 1;
      this.waves.set(lesson, count);
      if (!isBasic(lesson) || count >= patience) this.learn(lesson);
    }
    this.tried.clear();
  }

  /** 點了畫面。只要看一眼的那句，看到了就能點掉；剛跳出來的不算，那一下是在點別的。 */
  tap() { if (this.now === 'evolve' && this.age >= tapAfter) this.learn('evolve'); }

  /** 過了 gap 毫秒之後該顯示哪一句。null 是什麼都不顯示。 */
  look(sight: Sight, gap = 0): Beat | null {
    this.age += gap;
    this.expire(sight);
    const next = this.now && this.fits(this.now, sight) ? this.now : this.choose(sight);
    if (next !== this.now) { this.age = 0; this.now = next; }
    if (next) this.tried.add(lessonOf(next));
    return next;
  }

  private expire(sight: Sight) {
    if (this.now === 'chain' && this.age >= readTime && this.known.has('chain')) this.merging = false;
    if (this.now === 'evolve' && (this.age >= glance || sight.pick !== null)) this.learn('evolve');
    if (this.now && this.now !== 'aid-cut' && lessonOf(this.now) === 'aid' && this.age >= askTime) this.learn('aid');
  }

  private choose(sight: Sight): Beat | null {
    const order: Beat[] = ['chain', 'pick', 'count', 'ward', 'aid-cut', 'aid-me', 'aid', 'aid-other', 'evolve', 'charge', 'guard'];
    return order.find(beat => this.fits(beat, sight)) ?? null;
  }

  /** 這一句現在說得通嗎。 */
  private fits(beat: Beat, { free, canPair, left, best, pick, partner, outside, skill, ward, needy, rescuing }: Sight): boolean {
    if (beat === 'chain') return this.merging;
    if (this.known.has(lessonOf(beat))) return false;
    if (beat === 'aid-cut') return rescuing;
    if (rescuing) return false;
    if (beat === 'aid-me') return needy === 'me';
    if (beat === 'aid') return needy === 'homura';
    if (beat === 'aid-other') return needy === 'other';
    if (!free) return false;
    switch (beat) {
      // 選到不能配的牌不算選到；放掉再重選也還在同一課。
      case 'pick': return canPair && best !== null && partner === null;
      case 'count': return canPair && pick !== null && partner !== null;
      case 'ward': return ward && !canPair && outside > 0 && outside <= wardRoom;
      // 已經選著牌就先不插話，等放掉或下一次再說。
      case 'evolve': return this.evolved && canPair && pick === null;
      case 'charge': return skill;
      // 第一對打完才教：這時看得到還差幾張，也還有一對可以補。
      case 'guard': return canPair && left === 1 && outside > 0;
    }
  }
}

/** 存檔 `hints` 裡的寫法。別的系統也會用同一個清單，所以加上前綴。 */
const prefix = 'teach:';
export const hintOf = (lesson: Lesson) => prefix + lesson;
/** 已經教過哪些。打贏過任何首領的玩家早就會基本操作，不重播，只補沒遇過的。 */
export function seenLessons(hints: readonly string[], veteran: boolean): Lesson[] {
  return lessons.filter(lesson => hints.includes(hintOf(lesson)) || veteran && isBasic(lesson));
}
