// 從資料夾找出有哪些首領，需要時才載入。加一隻首領不必改這裡。
import { bosses } from '../shell/catalog';
import { CodeMissing } from '../shell/collect';
import type { ResourceScope } from '../stage/resources';
import { Boss } from './boss';
import type { BossDef, BossLayout, Moment, ShowLayout } from './types';

const layouts = import.meta.glob<BossLayout | ShowLayout>('../../assets/bosses/*/layout.json', { import: 'default' });
export const bossIds = () => [...bosses.keys()];

/** 載入一隻首領。scope 釋放時一起收掉。on 會收到牠每個動作的每個時刻。 */
export async function loadBoss(scope: ResourceScope, id: string, on?: (moment: Moment, action: string, ms: number) => void): Promise<Boss> {
  const def = bosses.get(id), find = (name: string) => layouts[`../../assets/bosses/${name}/layout.json`], layout = find(id), extra = find(id + '-show');
  if (!def || !layout) throw Error('沒有這隻首領：' + id);
  const read = (name: string, get: typeof layout) => get().catch(cause => { throw new CodeMissing('版面資料沒載到：' + name, { cause }); });
  const [spec, art, map, show] = await Promise.all([
    def() as Promise<unknown> as Promise<BossDef>, read(id, layout) as Promise<BossLayout>, scope.texture('bosses/' + id),
    // 特效和平靜的樣子是另一張圖集，沒有就只是沒有特效。
    extra && Promise.all([read(id + '-show', extra) as Promise<ShowLayout>, scope.texture(`bosses/${id}-show`)]).then(([layout, map]) => ({ layout, map })),
  ]);
  return scope.own(new Boss(spec, art, map, on, show));
}
