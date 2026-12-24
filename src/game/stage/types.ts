import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Air } from './air';
import type { Level } from './quality';
import type { ResourceScope } from './resources';

export type Point = readonly [x: number, y: number, z: number];
/** 一個鏡位：站在哪、看哪裡、視角多大。`fov` 是直向視角，寬螢幕看到更多左右。 */
export interface Shot { readonly at: Point; readonly look: Point; readonly fov: number }

/** 兩個鏡位之間怎麼走。沒寫就直線移動。 */
export interface Walk { readonly seconds: number; readonly via?: readonly Shot[]; /** 走路的上下起伏，公尺。 */ readonly step?: number }

/** 鏡頭小動作（推近、震動）最多能離開鏡位多遠，公尺。超過就會看到場景邊緣。 */
export interface Room { readonly side: number; readonly up: number; readonly down: number; readonly near: number }

/** 載好的 3D 場景。物件掛在 `scene`，貼圖和自訂資源透過 `scope` 登記，釋放由舞台負責。 */
export interface StageSet {
  readonly scene: Scene;
  readonly shots: Readonly<Record<string, Shot>>;
  /** 鍵是「從>到」。 */
  readonly walks?: Readonly<Record<string, Walk>>;
  /** 平面角色用的光。沒寫就用晴天的預設值。 */
  readonly air?: Air;
  /** 鏡頭小動作的範圍。沒寫就用舞台的預設值。 */
  readonly room?: Room;
  /** 鏡頭平時像呼吸一樣輕輕晃動的幅度，公尺。沒寫就不動。 */
  readonly sway?: number;
  /** 進場：第一格畫面之前呼叫，只畫一次的東西（例如影子）在這裡做。顯示卡資源被系統收回又還回來時會再呼叫一次。 */
  enter?(renderer: WebGLRenderer): void;
  /** 每格呼叫一次。`time` 是累計秒數，切到背景時不會跳。 */
  update?(time: number, delta: number, camera: PerspectiveCamera): void;
  /** 換到首領的第幾階（0～3），用幾秒轉過去。 */
  phase?(form: number, seconds: number): void;
  /** 日蝕程度 0～1；null 是照階段原本的設定。 */
  eclipse?(amount: number | null, seconds: number): void;
  /** 畫質或簡化演出改變時呼叫，載好後一定先呼叫一次。`calm` 時不能有閃電之類的強閃光。 */
  tune?(level: Level, calm: boolean): void;
  /** 離場：還看得到畫面，之後才釋放。 */
  leave?(): void;
}

export interface StageSetDef {
  /** 進場前要載好的素材代號，用來算載入進度。 */
  readonly assets: readonly string[];
  load(scope: ResourceScope): Promise<StageSet>;
}
