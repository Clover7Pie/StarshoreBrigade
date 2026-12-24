import type { Group } from 'three';
import type { ResourceScope } from '../stage/resources';
import type { Stage } from '../stage/stage';
import type { Device } from './device';
import type { Navigator } from './navigator';

/** 開畫面時拿到的東西。`scope` 和 `layer` 屬於這個畫面，離開時由外殼釋放，畫面自己不用收。 */
export interface ScreenContext {
  readonly nav: Navigator;
  readonly device: Device;
  readonly stage: Stage;
  /** 載貼圖、登記要釋放的 3D 資源。 */
  readonly scope: ResourceScope;
  /** 這個畫面放進目前場景的 3D 物件。面板沒有自己的場景，也可以用，但通常不需要。 */
  readonly layer: Group;
}

export interface ScreenView {
  /** 疊在 3D 畫布上的介面。 */
  readonly el: HTMLElement;
  /** 鏡頭到位、可以操作時呼叫。 */
  enter?(): void;
  /** 開始離開時呼叫，此時已不能操作。 */
  leave?(): void;
  /** 計時器、事件等介面以外的東西在這裡停掉。 */
  dispose?(): void;
}

export interface ScreenDef {
  readonly id: string;
  /** 給螢幕閱讀器和分頁標題用的名稱。 */
  readonly name: string;
  /** `scene` 佔滿畫面、一次一個；`panel` 疊在目前畫面上，返回就關掉。 */
  readonly kind: 'scene' | 'panel';
  /** 3D 場景與鏡位。和前一個畫面同場景時，鏡頭直接走過去，不重新載入。只有 `scene` 需要。 */
  readonly view?: { readonly set: string; readonly shot: string };
  readonly placeholder?: boolean;
  /** 同一個畫面現在演的是哪一份內容。換了一份就離開再進場，例如一段劇情直接接下一段。 */
  readonly subject?: unknown;
  open(context: ScreenContext): ScreenView | Promise<ScreenView>;
}
