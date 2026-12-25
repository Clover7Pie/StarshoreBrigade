// 小人的資料格式。衣服和劍是素材，動作是共用資料，三邊互相不認識：
// 動作裡出現任何衣服或劍的名字，單元測試就不會過。
import type { Channel, Face, Hand, Tool } from './pose';

export type Point = readonly [x: number, y: number];
/** 圖素 → 骨架座標：x' = a·x + c·y + e，y' = b·x + d·y + f。 */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** 圖集裡的一塊圖，以及它鋪在骨架上的哪裡。由 `scripts/art/puppet.mjs` 產生，不要手改。 */
export interface LayerArt {
  /** 放在哪一層，名稱見骨架的 `layers`。 */
  readonly slot: string;
  /** 同一層有好幾張可以換的圖：表情、手勢。 */
  readonly variant?: string;
  /** 這塊圖在自己的座標裡佔的範圍 [x, y, 寬, 高]。沒有 `map` 時就是骨架座標。 */
  readonly rect: readonly [number, number, number, number];
  /** 在圖集的位置 [左, 上, 寬, 高]，0～1，兩種尺寸的圖集共用。 */
  readonly at: readonly [number, number, number, number];
  /** 網格一格多大，以及有圖的格子：[第幾列, 從第幾欄, 到第幾欄]。 */
  readonly grid: number;
  readonly cells: readonly (readonly [number, number, number])[];
  readonly map?: Matrix;
  /** 圖是直直的一條（辮子）：起點 y、中線 x、長寬各放大多少。 */
  readonly strip?: { readonly top: number; readonly middle: number; readonly along: number; readonly across: number };
}

/** 一套衣服：`src/assets/characters/<角色>-<衣服>/layout.json`。 */
export interface OutfitLayout { readonly name: string; readonly layers: readonly LayerArt[] }

/** 一位角色共用的頭和手：`src/assets/characters/<角色>/layout.json`。 */
export interface HeadLayout extends OutfitLayout {
  /** 握劍的手：手腕到握點的位移（手掌朝右時），以及劍和手掌的夾角。 */
  readonly grip: { readonly at: Point; readonly turn: number };
  /** 這位角色和共用骨架不同的地方。 */
  readonly rig?: Partial<RigSpec>;
  /** 每件道具敲到東西的那一點：離握點多遠、橫向多少，方向和劍一樣。 */
  readonly tools?: Partial<Readonly<Record<Tool, Point>>>;
}

/** 一把劍：寫在 `src/assets/swords/<代號>/asset.json` 的 `sword`。單位是骨架像素，原點是握點，劍尖朝右。 */
export interface SwordArt {
  readonly name: string;
  /** 整張圖佔的範圍 [x, y, 寬, 高]。 */
  readonly box: readonly [number, number, number, number];
  readonly tip: Point;
  /** 護手外側，刃從這裡開始。 */
  readonly edge: number;
  /** 劍光由亮到暗三種顏色，以及劍身發光的顏色。 */
  readonly light: readonly [string, string, string];
  readonly glow: string;
}

// ── 骨架 ──

export type Skin = 'torso' | 'neck' | 'body' | 'armN' | 'armF' | 'chain' | 'bag' | 'strap' | 'head' | 'handN' | 'handF' | 'sword';
export interface LayerSpec {
  readonly slot: string;
  readonly skin: Skin;
  /** 投在身體上的柔和影子：[往右, 往下, 濃度]。 */
  readonly cast?: readonly [number, number, number];
  /** 頭部前後層左右、上下錯開多少，以及髮尾晃動的幅度。 */
  readonly depth?: readonly [side: number, nod: number, sway: number];
}
/** 會延遲擺動的長條。`curve` 是母圖上的中線。 */
export interface ChainSpec {
  readonly curve: readonly Point[];
  readonly links: number;
  readonly on: 'head' | 'chest' | 'hips';
  readonly gravity: number;
  readonly air: number;
  /** 掛點移動時多少比例會落在後面。 */
  readonly inertia: number;
  /** 多用力回到原本的形狀。 */
  readonly stiff: number;
  /** 根部固定的程度。 */
  readonly lock: number;
  /** 相鄰兩節最多彎多少、整條最多轉多少（弧度）。 */
  readonly bend?: number;
  readonly most?: number;
  /** 掛點轉很多時，形狀最多跟著轉大約多少（弧度）。沒寫就整個跟著轉。頭低下去時辮子才會垂著，不會翹起來。 */
  readonly follow?: number;
  readonly wave: number;
  readonly phase: number;
  /** 貼著哪條腿（衣襬）。 */
  readonly leg?: 'N' | 'F';
  /** 腿抬多少，衣襬跟著轉幾成。沒寫是 .62；下襬很寬、開衩的大衣寫小一點，蹲下時才蓋得住大腿外側。 */
  readonly cling?: number;
}
/** 座標是母圖像素，x 往右、y 往下；角度是度數，0 向右、90 向下。N 是靠近鏡頭的一側，F 是遠側。 */
export interface RigSpec {
  readonly ground: number;
  /** 兩腳中間的 x。 */
  readonly middle: number;
  /** 腳底到頭頂的像素數，用來換算公尺。 */
  readonly tall: number;
  readonly joint: Readonly<Record<'hip' | 'waist' | 'neck' | 'shoulderN' | 'wristN' | 'shoulderF' | 'wristF' | 'hipN' | 'ankleN' | 'hipF' | 'ankleF' | 'ballN' | 'ballF', Point>>;
  /** 手肘、膝蓋在整條的什麼比例。 */
  readonly fold: Readonly<Record<'armN' | 'armF' | 'legN' | 'legF', number>>;
  /** 關節前後各多長一段用曲線過彎。 */
  readonly bend: { readonly arm: number; readonly leg: number };
  /** 髖部兩條分界線：線上方跟骨盆、下方跟大腿，中間平滑過渡。 */
  readonly hipLine: { readonly near: readonly [Point, Point]; readonly far: readonly [Point, Point]; readonly split: readonly Point[]; readonly band: readonly [number, number] };
  /** 這兩個高度之間彎腰。 */
  readonly spine: readonly [number, number];
  /** 轉體時胸口橫移的範圍。 */
  readonly twist: { readonly x: readonly [number, number, number]; readonly y: readonly [number, number]; readonly far: number };
  readonly bag: { readonly pivot: Point; readonly mass: Point };
  /** 頭髮整片晃動的轉軸與長度範圍。 */
  readonly hair: { readonly pivot: Point; readonly from: number; readonly to: number };
  readonly chains: Readonly<Record<string, ChainSpec>>;
  /** 由後往前。 */
  readonly layers: readonly LayerSpec[];
  /** 這位角色演同一套動作時的個性。沒寫就完全照動作資料。 */
  readonly manner?: Manner;
}
/** 個性：1 或 0 是不調整。只影響姿勢，時刻和總長不變。 */
export interface Manner {
  /** 重心平常就壓低幾像素。 */
  readonly low?: number;
  /** 往下蹲的幅度幾倍、往上跳的幅度幾倍（含抬腳）。 */
  readonly dip?: number;
  readonly rise?: number;
  /** 彎腰和轉體的幅度幾倍。 */
  readonly lean?: number;
  /** 步伐幾倍大，以及站著時近側腳、遠側腳各往外多少像素（往前是正的）。 */
  readonly stride?: number;
  readonly stand?: readonly [near: number, far: number];
  /** 握劍的手揮之前多往回帶、揮完多甩出去多少，0～1。 */
  readonly swing?: number;
  /** 快慢落差，0～.6：起步和收尾拖一點，揮下去和落地快一點。 */
  readonly pace?: number;
}

// ── 動作 ──

export type Easing = 'lin' | 'io' | 'in' | 'out' | 'in3' | 'inout3' | 'hop';
/** [第幾秒, 數值, 到達這一格用的緩動]。`'S'` 是站姿的值，每個動作都從站姿出發、回到站姿時用。 */
export type Key = readonly [time: number, value: number | 'S', easing?: Easing];
/**
 * 動作送出的時刻：
 * launch 起步、land 到位、hit 揮中、block 擋到、recover 收勢（之後可以接別的動作）、step 腳落地、end 播完。
 */
export type Moment = 'launch' | 'land' | 'hit' | 'block' | 'recover' | 'step' | 'end';
/** 一個動作。時間單位是秒，指的是自然速度；播放時可以指定總長度，會等比例縮放。 */
export interface ActionSpec {
  readonly name: string;
  readonly seconds: number;
  readonly loop?: boolean;
  /** 播完接哪個動作。沒寫就停在最後的姿勢，等下一個指令。 */
  readonly next?: string;
  /** 從這個動作離開時，至少花多久接到下一個姿勢（毫秒）。姿勢離站姿很遠時才要寫。 */
  readonly leave?: number;
  /** 離開時手和劍照原路轉回去，不走最短的那一邊。最短的路會讓劍掃過臉時才要寫。 */
  readonly unwind?: boolean;
  /** 呼吸幅度，0～1。 */
  readonly breath?: number;
  readonly keys: Partial<Readonly<Record<Channel, readonly Key[]>>>;
  readonly face?: readonly (readonly [time: number, face: Face])[];
  readonly hand?: readonly (readonly [time: number, hand: Hand])[];
  /** 手上改拿哪件道具，`null` 是換回劍。沒有這件道具的角色繼續拿劍。 */
  readonly tool?: readonly (readonly [time: number, tool: Tool | null])[];
  /** 劍繞到身體後面的時段。 */
  readonly behind?: readonly (readonly [from: number, to: number])[];
  /** 在第幾秒眨眼。停在最後姿勢的動作可以寫超過長度的時間。 */
  readonly blink?: readonly number[];
  readonly moments?: readonly (readonly [time: number, moment: Moment])[];
  /** 出劍的時段，給劍光用。 */
  readonly swings?: readonly (readonly [from: number, to: number])[];
  /** 命中時幾乎停住的一小段：[從幾秒, 停多久, 停住時的速度]。 */
  readonly holds?: readonly (readonly [at: number, seconds: number, rate: number])[];
}
