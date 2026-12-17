import type { BossPackage } from '../../commissions';
import { silkBattle } from './battle';
import { silkStage } from './stage';

const silk: BossPackage = {
  id: 'silk',
  story: '地底洞窟沒有日光，幽絲蛛后仍能用腹部的魔眼追蹤踩過蛛網的獵物。牠把細絲穿過發光菌菇的傘柄，再沿岩壁織成一張又一張網。每當一端震動，另一端也跟著收緊。熟悉這個規律的獵人會等隊友站穩，再用彼此相連的蛛絲破開牠的包圍。',
  stage: silkStage,
  battle: silkBattle,
};

export default silk;
