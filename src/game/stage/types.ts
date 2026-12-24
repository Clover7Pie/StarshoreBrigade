import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { ResourceScope } from './resources';

export type Point = readonly [x: number, y: number, z: number];
/** 一個鏡位：站在哪、看哪裡、視角多大。`fov` 是直向視角，寬螢幕看到更多左右。 */
export interface Shot { readonly at: Point; readonly look: Point; readonly fov: number }

/** 兩個鏡位之間怎麼走。沒寫就直線移動。 */
export interface Walk { readonly seconds: number; readonly via?: readonly Shot[]; /** 走路的上下起伏，公尺。 */ readonly step?: number }

/** 載好的 3D 場景。物件掛在 `scene`，貼圖和自訂資源透過 `scope` 登記，釋放由舞台負責。 */
export interface StageSet {
  readonly scene: Scene;
  readonly shots: Readonly<Record<string, Shot>>;
  /** 鍵是「從>到」。 */
  readonly walks?: Readonly<Record<string, Walk>>;
  /** 進場：第一格畫面之前呼叫，只畫一次的東西（例如影子）在這裡做。顯示卡資源被系統收回又還回來時會再呼叫一次。 */
  enter?(renderer: WebGLRenderer): void;
  /** 每格呼叫一次。`time` 是累計秒數，切到背景時不會跳。 */
  update?(time: number, delta: number, camera: PerspectiveCamera): void;
  /** 離場：還看得到畫面，之後才釋放。 */
  leave?(): void;
}

export interface StageSetDef {
  /** 進場前要載好的素材代號，用來算載入進度。 */
  readonly assets: readonly string[];
  load(scope: ResourceScope): Promise<StageSet>;
}
