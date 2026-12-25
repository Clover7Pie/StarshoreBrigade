// 場上的人怎麼載入。四位都有小人之後，原本暫代的平面角色已經拿掉，只留大家共用的入口。
import { outfitFor } from '../../port/people';
import { loadPuppet, outfitsOf } from '../../puppet/load';
import type { Player } from '../../puppet/player';
import type { Puppet } from '../../puppet/puppet';
import type { ResourceScope } from '../../stage/resources';

/** 場上的一個人要會的事。 */
export type Body = Pick<Puppet, 'root' | 'standing' | 'play' | 'follow' | 'edge' | 'draw' | 'dispose'> & { readonly player: Pick<Player, 'advance' | 'action' | 'length' | 'now' | 'swinging'> };

/** 載入一位角色的小人，穿 costume 那一套；她沒有那一套就穿平常的。 */
export const loadBody = (scope: ResourceScope, who: string, sword: string, costume: string): Promise<Body> => loadPuppet(scope, who, { sword, outfit: outfitFor(costume, outfitsOf(who)) });
