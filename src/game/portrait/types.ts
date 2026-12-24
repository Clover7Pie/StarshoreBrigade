export type Spot = readonly [x: number, y: number];
export type Box = readonly [x: number, y: number, w: number, h: number];

/** 六種表情。closed 是閉著眼睛的表情，不會再眨眼。 */
export const moods = ['normal', 'happy', 'angry', 'sad', 'surprised', 'closed'] as const;
export type Mood = typeof moods[number];

/** `src/assets/portraits/<角色>/layout.json`，由 art/story/portraits.mjs 產生。box 是定稿圖上的位置，at 和 open、shut 是拼圖上的位置。 */
export interface PortraitLayout {
  readonly art: Spot;
  readonly sheet: Spot;
  readonly body: { readonly box: Box; readonly at: Spot };
  readonly face: {
    readonly box: Box;
    readonly moods: Readonly<Record<Mood, { readonly open: Spot; readonly shut: Spot }>>;
    /** 兩隻眼睛的分界。 */
    readonly split: number;
    /** 閉眼線，左右眼各一條：y = a + b·x + c·x²。 */
    readonly lids: readonly (readonly [number, number, number])[];
  };
  /** 會自己晃的零件。在拼圖裡是放倒的：原本的 (x, y) 存在 (y, x)。 */
  readonly parts: readonly { readonly id: string; readonly box: Box; readonly at: Spot }[];
}

/** 會擺動的一束：從根部沿著 path 到末端，越靠末端擺得越大、越晚動。 */
export interface Strand {
  readonly path: readonly Spot[];
  /** 離 path 多遠以內會被帶動。 */
  readonly wide: number;
  /** 末端擺動的幅度。 */
  readonly swing: number;
  /** 幾秒擺一次，不寫是 2.6。 */
  readonly period?: number;
  /** 只帶動這個零件，不寫是帶動身體。 */
  readonly part?: string;
}

/** 一個角色怎麼呼吸、哪裡會飄。座標都是定稿圖的像素。加角色就加一份 `people/<角色>.ts`。 */
export interface Person {
  readonly id: string;
  readonly name: string;
  /** 名牌的顏色，用 tokens.css 的四種牌色。 */
  readonly tone: 'fire' | 'ice' | 'thunder' | 'dark';
  /** 頭頂、下巴、肩膀、腰的高度。腰以下不動。 */
  readonly top: number; readonly chin: number; readonly shoulder: number; readonly waist: number;
  readonly neck: Spot;
  readonly chest: Spot;
  /** 對話框上緣對到圖上多高：頭頂到這裡會露出來。 */
  readonly show: number;
  /** 站位的中心線，通常是臉的中間。 */
  readonly middle: number;
  /** 一次呼吸幾秒。 */
  readonly breath: number;
  readonly strands: readonly Strand[];
}
