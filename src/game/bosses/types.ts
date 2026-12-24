// 首領的資料格式。一隻首領＝零件圖（素材）、骨架、數個動作；引擎不認識任何一隻首領。
import type { Matrix, Moment, Point } from '../puppet/types';

export type { Matrix, Moment, Point };

/** 圖集裡的一層，由後往前排。由 `scripts/art/boss.mjs` 產生，不要手改。座標都是定稿圖的像素，y 往下。 */
export interface PartArt {
  readonly id: string;
  readonly name?: string;
  /** 跟著哪個零件動。null 是身體本身，或留在地上的東西。 */
  readonly parent: string | null;
  /** 關節；附加零件是根部，長出來時從這裡開始變大。 */
  readonly pivot: Point;
  /** 圖佔的範圍 [x, y, 寬, 高]，和在圖集的位置（0～1）。 */
  readonly rect: readonly [number, number, number, number];
  readonly at: readonly [number, number, number, number];
  /** `rect` 不是定稿座標時，怎麼換過去。 */
  readonly map?: Matrix;
  /** glow 是暈開的光，water 是地上的海水，feet 是每隻腳下的影子。 */
  readonly kind?: 'glow' | 'water' | 'feet';
  /** 貼在上一層零件表面，自己不是一個關節：裂縫、光、前片。 */
  readonly skin?: true;
  /** 平鋪在地上的水。 */
  readonly flat?: true;
  /** 哪幾個階段（0～3）才有。沒寫就一直都有。 */
  readonly forms?: readonly number[];
}
/** 一個階段的顏色：[明度, 飽和, 偏紫]，以及裂縫和眼睛的 [亮度, 光暈]。 */
export interface Grade { readonly name: string; readonly grade: readonly [number, number, number]; readonly glow: readonly [number, number] }
/** `src/assets/bosses/<代號>/layout.json`。 */
export interface BossLayout { readonly name: string; readonly canvas: readonly [number, number]; readonly grades: readonly Grade[]; readonly parts: readonly PartArt[] }

// ── 骨架 ──

/** 兩節的腳。腳尖釘在地上的位置，膝蓋自己算。 */
export interface LimbSpec {
  readonly upper: string; readonly lower: string;
  /** 腳尖踩地的點。 */
  readonly tip: Point;
  /** 腳下影子的大小，1 是圖的原寸。 */
  readonly shade: number;
}
/** 會晚一點才跟上的零件：礁石、珊瑚、下顎。 */
export interface LagSpec {
  /** 重心，和關節的連線就是晃動的方向。 */
  readonly mass: Point;
  /** 自然晃動的頻率（每秒幾次）、衰減（1 剛好不回彈）、受慣性影響多少、最多轉幾度。 */
  readonly hz: number; readonly damp: number; readonly gain: number; readonly most: number;
}
export interface BossRig {
  /** 站的位置：腳底的 y、中央的 x。 */
  readonly ground: number; readonly middle: number;
  /** 腳底到最高點的像素數，用來換算公尺。 */
  readonly tall: number;
  /** 圖要裝得下所有動作和階段：中央往左右、腳底往上往下各多少像素。單元測試會量。 */
  readonly room: { readonly side: number; readonly up: number; readonly down: number };
  /** 身體零件，以及它的體積：中心、半徑、轉身時最凸的地方往左右和上下移多少像素。 */
  readonly body: { readonly part: string; readonly center: Point; readonly radius: Point; readonly shift: Point };
  /** 直接接在身體上的零件離鏡頭多近，-1～1。沒寫就照身體表面的弧度。 */
  readonly depth: Readonly<Record<string, number>>;
  readonly limbs: Readonly<Record<string, LimbSpec>>;
  readonly lags: Readonly<Record<string, LagSpec>>;
  /** 投在後面零件上的影子：哪些零件一起投、偏多少、多濃。 */
  readonly casts: readonly { readonly parts: readonly string[]; readonly by: Point; readonly power: number }[];
  /** 眨眼時縮起來的零件。 */
  readonly eyes: readonly string[];
  /** 特效要用的點：跟著哪個零件、在哪裡。 */
  readonly marks: Readonly<Record<string, { readonly on: string; readonly at: Point }>>;
}

// ── 動作 ──

/** 緩動：前四個和小人相同；heave 起步慢、最後一刻最快，over 衝過頭再回來，fall 自由落下。 */
export type Easing = 'lin' | 'io' | 'in' | 'out' | 'in3' | 'out3' | 'heave' | 'over' | 'fall';
/** [第幾秒, 數值, 到達這一格用的緩動]。 */
export type Key = readonly [time: number, value: number, easing?: Easing];
/**
 * 一個動作。時間單位是秒，指自然速度；播放時可以指定總長度，會等比例縮放。
 *
 * 數值名稱是「零件.欄位」：`r` 轉幾度（順時針為正）、`x` `y` 移幾像素、`s` 整個放大、`sx` `sy` 分開放大。
 * 腳是「腳.x」「腳.y」，y 為 0 就是踩著，那段時間 x 不能動。
 * 另外有 `lift` 整隻離地、`turn` 轉身、`nod` 低頭、`puff` 鼓起、`glow` 裂縫和眼睛加亮、`tide` 腳下的水（1 是全滿）。
 */
export interface BossAction {
  readonly name: string;
  readonly seconds: number;
  readonly loop?: boolean;
  /** 播完接哪個動作。沒寫就停在最後的姿勢。 */
  readonly next?: string;
  /** 從別的動作接過來花多久（毫秒）。命中的那一刻一定會接完。寫 0 就不接，直接從第一格開始（登場用）。 */
  readonly settle?: number;
  readonly keys: Readonly<Record<string, readonly Key[]>>;
  readonly blink?: readonly number[];
  readonly moments?: readonly (readonly [time: number, moment: Moment])[];
  /** 幾乎停住的一小段：[從幾秒, 停多久, 停住時的速度]。 */
  readonly holds?: readonly (readonly [at: number, seconds: number, rate: number])[];
}
/** `src/game/bosses/<代號>/index.ts` 的預設匯出。 */
export interface BossDef {
  readonly id: string;
  readonly name: string;
  /** 腳底到最高點，公尺。角色約 2.4。 */
  readonly height: number;
  readonly rig: BossRig;
  readonly actions: Readonly<Record<string, BossAction>>;
}
