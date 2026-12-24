// 從素材登記找出有哪些角色、衣服和劍，需要時才載入。加素材不必改程式。
import { assets } from '../shell/catalog';
import { CodeMissing } from '../shell/collect';
import type { ResourceScope } from '../stage/resources';
import { type Dressed, Puppet } from './puppet';
import type { HeadLayout, OutfitLayout, SwordArt } from './types';

const layouts = import.meta.glob<HeadLayout | OutfitLayout>('../../assets/characters/*/layout.json', { import: 'default' });
async function layout<T extends OutfitLayout>(id: string): Promise<T> {
  const load = layouts[`../../assets/characters/${id}/layout.json`];
  if (!load) throw Error(`沒有這位角色或這套衣服：${id}`);
  return await load().catch(cause => { throw new CodeMissing('版面資料沒載到：' + id, { cause }); }) as T;
}
const names = (kind: string) => [...assets.keys()].filter(id => id.startsWith(kind + '/')).map(id => id.slice(kind.length + 1));

/** 這位角色有哪些衣服。 */
export const outfitsOf = (who: string) => names('characters').filter(id => id.startsWith(who + '-')).map(id => id.slice(who.length + 1));
/** 有會動小人的角色。只有一張暫代平面圖、還沒有衣服的不算。 */
export const puppets = () => names('characters').filter(id => !id.includes('-') && outfitsOf(id).length > 0);
const swordArt = (id: string) => (assets.get('swords/' + id) as { sword?: SwordArt } | undefined)?.sword;
export const swordIds = () => names('swords').filter(swordArt);

export async function loadOutfit(scope: ResourceScope, who: string, outfit: string): Promise<Dressed<OutfitLayout>> {
  const id = `${who}-${outfit}`, [art, map] = await Promise.all([layout<OutfitLayout>(id), scope.texture('characters/' + id)]);
  return { id: outfit, art, map };
}
export async function loadSword(scope: ResourceScope, id: string): Promise<Dressed<SwordArt>> {
  const art = swordArt(id);
  if (!art) throw Error('這把劍沒有握點等資料：' + id);
  return { id, art, map: await scope.texture('swords/' + id) };
}
/** 載入一位角色，穿好衣服、拿好劍。scope 釋放時小人一起收掉。 */
export async function loadPuppet(scope: ResourceScope, who: string, { outfit = outfitsOf(who)[0] ?? '', sword }: { readonly outfit?: string; readonly sword?: string } = {}): Promise<Puppet> {
  const [art, map, clothes, blade] = await Promise.all([layout<HeadLayout>(who), scope.texture('characters/' + who), loadOutfit(scope, who, outfit), sword ? loadSword(scope, sword) : null]);
  const puppet = scope.own(new Puppet({ id: who, art, map }));
  puppet.wear(clothes);
  if (blade) puppet.hold(blade);
  puppet.draw();
  return puppet;
}
