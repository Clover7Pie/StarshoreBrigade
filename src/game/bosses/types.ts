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
  /** 跟著天象明暗的記號：日紋、月紋、日輪、月輪；core 是核心的光圈，一直亮著。沒寫就不變。 */
  readonly sign?: Sign;
  /** 整件都是光源（`shine.lamp` 的首領才有）：身體和光的顏色太近，不能靠顏色分。 */
  readonly lamp?: true;
  /** 哪幾個階段（0～3）才有。沒寫就一直都有。 */
  readonly forms?: readonly number[];
}
export type Sign = 'sun' | 'moon' | 'core';
/** 一個階段的顏色：[明度, 飽和, 偏紫]，以及裂縫和眼睛的 [亮度, 光暈]。`sign` 是日月記號輪到自己、沒輪到時各亮多少，0 是熄掉的灰銀色。 */
export interface Grade { readonly name: string; readonly grade: readonly [number, number, number]; readonly glow: readonly [number, number]; readonly sign?: readonly [now: number, off: number] }
/** `src/assets/bosses/<代號>-show/layout.json`：特效和平靜的樣子。由 `scripts/art/boss-show.mjs` 產生，不要手改。 */
export interface ShowLayout {
  /** 每張圖在圖集的位置（0～1）、原圖的寬高、對準點（0～1），像水一樣會晃的才有 `water`。 */
  readonly arts: Readonly<Record<string, { readonly at: readonly [number, number, number, number]; readonly size: readonly [number, number]; readonly pivot: Point; readonly water?: true }>>;
  /** 平靜的樣子：佔定稿座標的哪裡，眼皮各在哪。 */
  readonly calm?: { readonly art: string; readonly rect: readonly [number, number, number, number]; readonly lids: readonly { readonly art: string; readonly rect: readonly [number, number, number, number] }[] };
}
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
  /** 象腳那種粗腿才寫：腳底永遠是平的，身體壓低時有多少是用變短表現（0～1，約 .97），其餘是彎膝蓋。 */
  readonly stout?: number;
  readonly lags: Readonly<Record<string, LagSpec>>;
  /** 投在後面零件上的影子：哪些零件一起投、偏多少、多濃。 */
  readonly casts: readonly { readonly parts: readonly string[]; readonly by: Point; readonly power: number }[];
  /** 眨眼時縮起來的零件。 */
  readonly eyes: readonly string[];
  /** 特效要用的點：跟著哪個零件、在哪裡。 */
  readonly marks: Readonly<Record<string, { readonly on: string; readonly at: Point }>>;
  /** 可以一片一片打掉的零件，由 `boss.plates()` 決定掉了沒：掉下來會摔到地上，之後再從關節長回來。 */
  readonly plates?: readonly string[];
  /** 平靜的樣子怎麼呼吸：哪一塊跟著哪個零件的 `x` `y` 動，離中心多遠就不動。有平靜圖才要寫。 */
  readonly calm?: readonly { readonly on: string; readonly at: Point; readonly radius: Point }[];
}

// ── 動作 ──

/** 特效的數值。沒寫的 `s` `sx` `sy` `a` 是 1，其他是 0。 */
export type EffectChannel = 'x' | 'y' | 's' | 'sx' | 'sy' | 'r' | 'spin' | 'lean' | 'a' | 'cut' | 'white';
/**
 * 一片特效。跟著動作的時間走，所以倍速、暫停、逐格看都和動作一致；座標和動作相同，是定稿圖的像素。
 *
 * `x` `y` 移幾像素、`s` `sx` `sy` 放大、`r` 轉幾度（整張一起轉）、`spin` 先轉再壓扁（漩渦用）、`lean` 頂端往旁邊倒幾像素、
 * `a` 透明度、`cut` 從邊緣破開散掉（0 完整、1 沒了）、`white` 變白。
 */
export interface EffectSpec {
  /** 圖的名字。寫成 [第幾秒, 名字] 就會依序換張。 */
  readonly art: string | readonly (readonly [time: number, art: string])[];
  /** 在首領後面還是前面。都在角色後面，不會蓋住角色。 */
  readonly layer: 'back' | 'front';
  /** 圖的對準點放在哪。寫了 `on` 就是離那個點多遠。 */
  readonly at: Point;
  readonly on?: string;
  /** 動作的第幾秒出現、待幾秒。`keys` 的時間從出現時算起。 */
  readonly from: number; readonly seconds: number;
  readonly keys?: Partial<Record<EffectChannel, readonly Key[]>>;
  /** 拋出去：每秒往右、往下幾像素，往下的加速度，每秒轉幾度。 */
  readonly fly?: readonly [vx: number, vy: number, fall: number, turn: number];
  /** 壓扁幾倍，平躺的漩渦用。 */
  readonly flat?: number;
  /** 只畫壓扁後靠後或靠前的一半，才能從首領或水柱的背後繞到前面。 */
  readonly half?: 'far' | 'near';
  /** 繞著對準點轉：橫向和縱向半徑、每秒幾度、從幾度開始。0 度是右邊、90 度最靠近鏡頭；`s` 變成半徑的倍數。配 `half` 就只畫後半圈或前半圈。 */
  readonly orbit?: readonly [rx: number, ry: number, speed: number, start: number];
  readonly flip?: true;
  /** 自己會亮，不吃場景的光。 */
  readonly light?: true;
  /** 強光，簡化演出時不畫。 */
  readonly flash?: true;
  /** 點綴，低畫質時不畫。 */
  readonly extra?: true;
  /** 取了名字，`boss.where(名字)` 就會回傳它現在的位置。 */
  readonly id?: string;
}

/** 緩動：前四個和小人相同；heave 起步慢、最後一刻最快，over 衝過頭再回來，fall 自由落下。 */
export type Easing = 'lin' | 'io' | 'in' | 'out' | 'in3' | 'out3' | 'heave' | 'over' | 'fall';
/** [第幾秒, 數值, 到達這一格用的緩動]。 */
export type Key = readonly [time: number, value: number, easing?: Easing];
/**
 * 一個動作。時間單位是秒，指自然速度；播放時可以指定總長度，會等比例縮放。
 *
 * 數值名稱是「零件.欄位」：`r` 轉幾度（順時針為正）、`x` `y` 移幾像素、`s` 整個放大、`sx` `sy` 分開放大。
 * 腳是「腳.x」「腳.y」，y 為 0 就是踩著，那段時間 x 不能動。
 * 另外有 `lift` 整隻離地、`turn` 轉身、`nod` 低頭、`puff` 鼓起、`glow` 裂縫和眼睛加亮、`tide` 腳下的水（1 是全滿），
 * `shed` 附加零件崩落了幾秒、`calm` 換成平靜的樣子（1 是全換）、`flare` 整隻被白光蓋住多少。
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
  readonly effects?: readonly EffectSpec[];
  /** 換階用：第幾秒開始換成新的外觀、花幾秒。用 `boss.evolve()` 播才會換。 */
  readonly morph?: readonly [at: number, seconds: number];
}
/** `src/game/bosses/<代號>/index.ts` 的預設匯出。 */
export interface BossDef {
  readonly id: string;
  readonly name: string;
  /** 腳底到最高點，公尺。角色約 2.4。 */
  readonly height: number;
  /** 眼睛和裂縫是什麼光。tint 是暈開的顏色；warm 只有黃到橘的光才寫，圖上那些顏色的地方會發光。ice 是身上有大塊冰的首領才寫，只有冰最亮的面和眼睛會發光。rose 是桃紅的寶石和刻紋。berry 是甲殼本身就是莓紅色的首領，只有最亮的桃紅會發光。lamp 不看顏色，只有標了 `lamp` 的零件會亮。tints 是四個階段各自的光色，沒寫就都用 tint。藍和綠的光都不用寫。整個沒寫是藍光。素材要用同一種（boss.json 的 `glow`）。 */
  readonly shine?: { readonly tint: string; readonly warm?: true; readonly ice?: true; readonly rose?: true; readonly berry?: true; readonly lamp?: true; readonly tints?: readonly [string, string, string, string] };
  /** 有日月記號的首領才寫：日、月、核心各是什麼顏色的光。寫了就只有記號會發光，`shine` 只決定閃白的顏色。素材的 boss.json 要寫 `signs`。 */
  readonly signs?: Readonly<Record<Sign, string>>;
  /** 每一階是第一階的幾倍大，腳底不動。沒寫就都一樣大。 */
  readonly sizes?: readonly [number, number, number, number];
  readonly rig: BossRig;
  readonly actions: Readonly<Record<string, BossAction>>;
}
