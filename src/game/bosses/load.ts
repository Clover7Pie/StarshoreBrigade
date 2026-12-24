// 從資料夾找出有哪些首領，需要時才載入。加一隻首領不必改這裡。
import { bosses } from '../shell/catalog';
import { CodeMissing } from '../shell/collect';
import type { ResourceScope } from '../stage/resources';
import { Boss } from './boss';
import type { BossDef, BossLayout, Moment } from './types';

const layouts = import.meta.glob<BossLayout>('../../assets/bosses/*/layout.json', { import: 'default' });
export const bossIds = () => [...bosses.keys()];

/** 載入一隻首領。scope 釋放時一起收掉。on 會收到牠每個動作的每個時刻。 */
export async function loadBoss(scope: ResourceScope, id: string, on?: (moment: Moment, action: string, ms: number) => void): Promise<Boss> {
  const def = bosses.get(id), layout = layouts[`../../assets/bosses/${id}/layout.json`];
  if (!def || !layout) throw Error('沒有這隻首領：' + id);
  const [spec, art, map] = await Promise.all([def() as Promise<unknown> as Promise<BossDef>, layout().catch(cause => { throw new CodeMissing('版面資料沒載到：' + id, { cause }); }), scope.texture('bosses/' + id)]);
  return scope.own(new Boss(spec, art, map, on));
}
