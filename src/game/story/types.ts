import type { Hero } from '../../hunt/heroes';
import type { Mood, Spot, Strand } from '../portrait/types';

/** 一句話。沒寫 who 是旁白。 */
export interface Line {
  /** 誰說的，角色代號。 */
  readonly who?: string;
  /** 說話時的表情，不寫就維持原樣。 */
  readonly face?: Mood;
  readonly text: string;
  /** 在旁邊聽的人換成什麼表情。 */
  readonly react?: Readonly<Record<string, Mood>>;
  /** 從這一句開始換成這張劇情圖；null 是回到 3D 場景。不寫就維持原樣。 */
  readonly picture?: string | null;
  /** 從這一句開始，劇情圖推近到 `pictures/<代號>.ts` 寫的 `close`。換圖就取消。 */
  readonly close?: boolean;
  /** 自動播放時，這一句多停幾秒，讓人把圖看完。 */
  readonly hold?: number;
  /** 大喊：對話框和鏡頭會震一下。 */
  readonly loud?: boolean;
  /** 從這一句開始慢慢換成場景的第幾種天色。不寫就維持原樣，一開場用 `place.phase`。 */
  readonly sky?: number;
}

/** 場景裡除了立繪還有誰。 */
export interface Extra {
  /** 會動的首領，或一張站在場景裡的圖（素材代號）。 */
  readonly boss?: string;
  readonly image?: string;
  readonly x: number; readonly z: number; readonly height: number;
  /** 圖的下緣留白佔多少，腳才踩得到地。 */
  readonly foot?: number;
}

/** 一段劇情。放在 `scripts/<代號>/index.ts`，資料夾名稱就是代號，不必改程式。 */
export interface Script {
  readonly id: string;
  readonly title: string;
  /** 看過後記進存檔的事件。 */
  readonly event: string;
  readonly place: {
    readonly set: string; readonly shot: string;
    /** 對話時鏡頭慢慢推向哪裡。 */
    readonly toward: readonly [number, number, number]; readonly by: number; readonly seconds: number;
    /** 地面落在畫面多高，見 `Stage.footing`。 */
    readonly footing?: number;
    /** 首領戰場的第幾階天色。 */
    readonly phase?: number;
  };
  /** 誰站哪一邊。 */
  readonly sides: Readonly<Record<string, 'left' | 'right'>>;
  readonly extra?: Extra;
  /** 略過之後讓玩家看的一句前情。 */
  readonly recap: string;
  readonly lines: readonly Line[];
  /** 這一段是 who 第一次出場。她早就在隊上的舊玩家，打完時改演這一版；圖鑑館重看照樣是原本的。 */
  readonly known?: { readonly who: Hero; readonly recap: string; readonly lines: readonly Line[] };
  /** 看完自動接著演的下一幕，可以換場景。兩幕算同一段：全部看完或在哪一幕略過，才算看過。 */
  readonly then?: Script;
}

/** 劇情圖裡的一層怎麼動。座標是原圖像素。 */
export interface Moving {
  readonly id: string;
  /** 比背景近多少。0 是和背景一起動，越大鏡頭移動時位移越多。 */
  readonly near: number;
  /** 以這一點為軸起伏。 */
  readonly pivot: Spot;
  /** 上下幾像素、脹縮幾成、傾斜幾度，幾秒一次。 */
  readonly rise?: number; readonly swell?: number; readonly tilt?: number; readonly period: number;
  readonly strands?: readonly Strand[];
  /** 藍綠色的光一明一暗的強度。 */
  readonly glow?: number;
  /** 胸口之類的地方一起一伏：以 at 為中心、reach 以內，往外脹 size 像素。 */
  readonly breaths?: readonly { readonly at: Spot; readonly reach: number; readonly size: number; readonly period: number }[];
  /** 從 pivot 往外散開，最後離中心多出幾成。一塊一塊各自轉一點點。 */
  readonly scatter?: number;
}

/** 沿著線流動的光點。 */
export interface Stream {
  readonly path: readonly Spot[];
  /** 同時有幾顆、走完要幾秒、多大、拖多長的尾巴（佔全長幾成）。 */
  readonly count: number; readonly seconds: number; readonly size: number; readonly tail?: number;
  readonly color: readonly [number, number, number];
}

/** 一張劇情圖怎麼演。素材在 `src/assets/story/<代號>/`，這份放 `pictures/<代號>.ts`。 */
export interface Picture {
  readonly id: string;
  /** 鏡頭看著哪一點、放大多少，從 from 慢慢移到 to。1 是剛好蓋滿畫面。 */
  readonly from: { readonly at: Spot; readonly zoom: number };
  readonly to: { readonly at: Spot; readonly zoom: number };
  readonly seconds: number;
  /** 劇本說到要推近的那一句時，再花幾秒移到這裡。 */
  readonly close?: { readonly at: Spot; readonly zoom: number; readonly seconds: number };
  /** 原圖這個高度以下沒有畫，要藏在對話框後面。 */
  readonly end?: number;
  readonly weather?: 'rain' | 'glint' | 'motes' | 'dust';
  /** 背景裡跟著風擺的地方，例如草叢。 */
  readonly back?: readonly Strand[];
  readonly streams?: readonly Stream[];
  /** 一出現是暗的，幾秒後轉亮。不閃白光，簡化演出時一開始就是亮的。 */
  readonly dawn?: number;
  /** 切成好幾塊的層（`<代號>-1`、`<代號>-2`…）只寫一份，每塊的節奏自動錯開。 */
  readonly layers: readonly Moving[];
}

/** `src/assets/story/<代號>/layout.json`，由 art/story/pictures.mjs 產生。 */
export interface PictureLayout {
  readonly size: Spot; readonly sheet: Spot;
  readonly layers: readonly { readonly id: string; readonly box: readonly [number, number, number, number]; readonly at: Spot }[];
}
