import { commissions as playable, createCommissions, type BossPackage } from '../../src/hunt/commissions';
import { bosses, bossIds } from '../../src/hunt/roster';
import crab from '../../src/hunt/bosses/crab';
import dragon from '../../src/hunt/bosses/dragon';

export * from '../../src/hunt/commissions';

// 僅供港口選單測試。還沒有接入的委託以簡稱代替立繪，使用正式名冊的名稱、地點及報酬。
const samples: BossPackage[] = [crab, dragon];
for (const id of bossIds) {
  if (id === 'crab' || id === 'dragon') continue;
  const portrait = playable.bossPortrait(id) ||
    `<svg class="beast" viewBox="0 0 90 60" aria-hidden="true"><text x="45" y="42" text-anchor="middle" fill="currentColor" font-size="24">${bosses[id].short}</text></svg>`;
  samples.push({ id, story: bosses[id].name + '的圖鑑測試故事', portrait, battle: {} });
}
export const commissions = createCommissions(samples);
