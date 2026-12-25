export type Spot = readonly [x: number, y: number];
type Box = readonly [x: number, y: number, w: number, h: number];

/**
 * 手怎麼握劍。長度沿劍的軸線量、以握點為 0、還沒加透視；劍尖朝鏡頭，所以越往劍尖放大越多。
 * 由 `art/characters/<角色>/cutin/cutin.json` 決定，和拿哪一把劍無關。
 */
export interface Grip {
  /** 握點：主手握住的握柄中心，定稿圖像素。 */
  readonly at: Spot;
  /** 劍尖往左下幾度，負的是往左上。 */
  readonly angle: number;
  /** 透視的強度：軸上 t 處放大 1 / (1 - persp·t) 倍。 */
  readonly persp: number;
  readonly toGuard: number; readonly toPommel: number;
  /** 護手、柄頭、劍尖佔的長度。 */
  readonly guardT: number; readonly pommelT: number; readonly tipT: number;
  readonly gripWidth: number;
  /** 握柄和劍身的夾角（正切值）。 */
  readonly bend: number;
}

/** `src/assets/cutins/<角色>/layout.json`，由 make.mjs 產生。box 是定稿圖上的位置，at 是拼圖上的位置。 */
export interface FigureLayout {
  readonly canvas: Spot;
  readonly sheet: Spot;
  readonly box: Box;
  readonly face: { readonly box: Box; readonly at: Spot };
  /** 握柄前面的手指，白色是手指。 */
  readonly fingers: { readonly box: Box; readonly at: Spot };
  readonly grip: Grip;
}

/** `src/assets/cutins/sword-<劍>/layout.json`：正常長度的平面劍，劍尖朝右，單位是大圖的像素。 */
export interface BladeLayout {
  readonly size: Spot;
  /** 中心線的高度。 */
  readonly axis: number;
  readonly pommel: number;
  /** 握柄從哪裡到哪裡、多粗。 */
  readonly grip: Spot; readonly thick: number;
  /** 護手結束、劍身開始。 */
  readonly edge: number;
  readonly tip: Spot;
  /** 護手、劍身的粗細倍率。 */
  readonly wide: Spot;
  /** 護手的長度，不寫就用角色預設。 */
  readonly guard?: number;
  /** 護手倍率在這一段慢慢換成劍身倍率。護手裝飾伸到劍身上時要拉長，才不會扭出折角。 */
  readonly ease?: Spot;
}

/** 會飄的一束：沿著 path 由根到尖。 */
export interface Wisp {
  readonly path: readonly Spot[];
  /** 離 path 多遠以內會被帶動。 */
  readonly wide: number;
  /** 平常擺動的幅度。 */
  readonly swing: number;
  /** 鏡頭或手猛動時往後甩的幅度。 */
  readonly whip: number;
  /** 擺動的快慢（每秒弧度）、沿線落後多少、起始相位。 */
  readonly speed: number; readonly lag: number; readonly phase: number;
  /** 越大越集中在尖端，不寫是 1.5。 */
  readonly power?: number;
}

/** 鏡頭：看著定稿圖的哪一點、看到多高、歪幾度（弧度）。 */
export type Look = readonly [x: number, y: number, tall: number, roll: number];

/** 一位角色怎麼演。加角色就加一份 `people/<角色>.ts` 和一份素材。 */
export interface Performer {
  readonly id: string;
  /** 另一套衣服飄的地方不同時，只寫會飄的布。鍵是衣服代號。 */
  readonly outfits?: Readonly<Record<string, { readonly wisps: readonly Wisp[] }>>;
  readonly name: string;
  /** 背景的主題。 */
  readonly element: 'thunder' | 'fire';
  /** 背景由暗到亮三色，以及速度線、名牌的顏色。 */
  readonly deep: string; readonly mid: string; readonly high: string; readonly accent: string;
  /** 兩隻眼睛，睜眼時閃光的位置。 */
  readonly eyes: readonly [Spot, Spot];
  /** 速度線從哪裡放射。 */
  readonly heart: Spot;
  readonly wisps: readonly Wisp[];
  /** 蓄力時的鏡頭：開始、睜眼前。 */
  readonly gather: readonly [Look, Look];
  /** 定格時整把劍要入鏡：畫面中心的 x、看得到的寬度下限與高度下限、圖的下緣。 */
  readonly hold: { readonly x: number; readonly wide: number; readonly tall: number; readonly floor: number };
  /** 出手前把劍收回多少、出手時刺出多少（沿劍的軸線）。 */
  readonly draw: number; readonly thrust: number;
  /** 出手前劍往下壓多少弧度，以及繞哪裡轉。由下往上掄的人才有。 */
  readonly swing: number; readonly pivot: Spot;
  /** 出手瞬間鏡頭歪多少，帶出揮動的方向。 */
  readonly whirl: number;
  /** 震動的大小，1 是普通。 */
  readonly weight: number;
  /** 0～1：這一點跟著手和劍一起動多少。 */
  reach(x: number, y: number): number;
  /** 技能名稱放哪裡：離左緣、離中線（往上為正），單位是畫面高度。 */
  readonly title: Spot;
}
