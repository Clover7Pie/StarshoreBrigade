// 從資料夾找出有哪些立繪，需要時才載入。加角色：素材一份、`people/<角色>.ts` 一份，不必改程式。
import { CodeMissing } from '../shell/collect';
import type { ResourceScope } from '../stage/resources';
import type { FigureOptions } from './figure';
import { Portrait } from './portrait';
import type { Person, PortraitLayout } from './types';

const layouts = import.meta.glob<PortraitLayout>('../../assets/portraits/*/layout.json', { import: 'default' });
/** 有立繪的角色。 */
export const people: ReadonlyMap<string, Person> = new Map(Object.values(import.meta.glob<Person>('./people/*.ts', { eager: true, import: 'default' })).map(person => [person.id, person]));

/** 載入一個人的立繪。scope 釋放時一起收掉。 */
export async function loadPortrait(scope: ResourceScope, id: string, options?: FigureOptions): Promise<Portrait> {
  const person = people.get(id), layout = layouts[`../../assets/portraits/${id}/layout.json`];
  if (!person || !layout) throw Error('沒有這個人的立繪：' + id);
  const [spec, map] = await Promise.all([layout().catch(cause => { throw new CodeMissing('版面資料沒載到：' + id, { cause }); }), scope.texture('portraits/' + id)]);
  return scope.own(new Portrait(person, spec, map, options));
}
