import type { BossPackage } from '../../commissions';
import { thunderBattle } from './battle';
import { thunderStage } from './stage';

const thunder: BossPackage = {
  id: 'thunder',
  story: '暴風山巔的採藥人靠金羽辨認雷鳴天鵬的飛向。雲最密時，牠會迎著風掠過山稜，一次展翼就撕開數道雷光。獵人發現眾人合力消除指定屬性的牌，可以打破羽翼間的雷電共鳴。牠失去升力後會落到石臺，這時收招便能合力追擊。',
  stage: thunderStage,
  battle: thunderBattle,
};

export default thunder;
