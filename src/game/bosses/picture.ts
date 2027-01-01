import type { BossId } from '../../hunt/roster';
import { assets, assetUrl } from '../shell/catalog';

/** 首領小圖：港口、地圖、公告卡、選隊、規則用的同一張。十隻都有，tests/unit/boss.test.ts 會檢查。 */
export const foePicture = (boss: BossId) => assetUrl(assets.get('scenes/harbor-foe-' + boss)!, 'full');
export const foeImage = (boss: BossId) => `<img src="${foePicture(boss)}" alt="" draggable="false">`;
