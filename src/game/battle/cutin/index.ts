// 大招特寫。加角色：素材一份（art/characters/<角色>/cutin/）、`people/<角色>.ts` 一份；加劍：`art/swords/<代號>/cutin.json` 一份。都不必改程式。
import { NoColorSpace, type Texture } from 'three';
import { assets } from '../../shell/catalog';
import { CodeMissing } from '../../shell/collect';
import { dressed, wornBy } from '../../portrait/worn';
import type { ResourceScope } from '../../stage/resources';
import { Cutin } from './cutin';
import type { BladeLayout, FigureLayout, Performer } from './types';

export { Cutin, type Ending, type PlayOptions } from './cutin';

const layouts = import.meta.glob<FigureLayout | BladeLayout>('../../../assets/cutins/*/layout.json', { import: 'default' });
/** 有特寫的角色。 */
export const performers: ReadonlyMap<string, Performer> = new Map(Object.values(import.meta.glob<Performer>('./people/*.ts', { eager: true, import: 'default' })).map(who => [who.id, who]));
/** 有平面圖、可以拿進特寫的劍。 */
export const cutinSwords = () => [...assets.keys()].filter(id => id.startsWith('cutins/sword-')).map(id => id.slice('cutins/sword-'.length));

export interface CutinOptions {
  /** 裝備的劍。沒有平面圖就拿基本劍。 */
  readonly sword: string;
  /** 穿哪一套。沒寫就照單機玩家選的那一套，連線時要寫隊友自己的。 */
  readonly costume?: string;
  /** 減少動態：改成靜態定格約 0.6 秒，沒有閃光和晃動。 */
  readonly calm?: boolean;
  /** 先知道技能名稱就一起準備好。 */
  readonly title?: string;
}

async function load<T extends FigureLayout | BladeLayout>(scope: ResourceScope, id: string): Promise<readonly [T, Texture]> {
  const [layout, map] = await Promise.all([layouts[`../../../assets/cutins/${id}/layout.json`]!().catch(cause => { throw new CodeMissing('版面資料沒載到：' + id, { cause }); }), scope.texture('cutins/' + id)]);
  // 特寫全程用圖檔原本的數值計算，y 往下，邊緣用預乘透明度才不會有雜邊。
  map.colorSpace = NoColorSpace; map.premultiplyAlpha = true; map.flipY = false;
  // 劍是沿長邊壓縮的，沒有這個花紋會變成雜點。
  map.anisotropy = 8;
  // 先解壓縮，送進顯示卡時才不會卡住。
  await (map.image as HTMLImageElement).decode?.().catch(() => {});
  return [layout as T, map];
}

/** 載入一位角色拿著某把劍的特寫。沒有圖的角色回傳 null，呼叫端照原本的方式演。scope 釋放時一起收掉。 */
export async function loadCutin(scope: ResourceScope, id: string, { sword, costume, calm, title }: CutinOptions): Promise<Cutin | null> {
  const worn = costume ?? wornBy(id), art = dressed('cutins', id, worn), base = performers.get(id), who = base && art !== id ? { ...base, ...base.outfits?.[worn] } : base, held = assets.has('cutins/sword-' + sword) ? sword : 'basic';
  if (!who || !assets.has('cutins/' + id)) return null;
  const [[figure, map], [layout, blade]] = await Promise.all([load<FigureLayout>(scope, art), load<BladeLayout>(scope, 'sword-' + held)]);
  const { glow } = (assets.get('swords/' + held) as unknown as { sword: { glow: string } }).sword;
  const cutin = scope.own(new Cutin(who, figure, map, { id: held, layout, map: blade, glow }, calm));
  if (title) cutin.write(title);
  return cutin;
}
