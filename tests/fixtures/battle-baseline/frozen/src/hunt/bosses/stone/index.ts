import type { BossPackage } from '../../commissions';
import { stoneBattle } from './battle';
import { stoneStage } from './stage';

const stone: BossPackage = {
  id: 'stone',
  story: '浮空岩島曾是山民觀雲和蓄水的地方。神殿落成那天，工匠才在山腳發現蒼岩玄龜沉睡的眼睛。玄龜甦醒後仍讓他們留在背上，每逢乾季就從島邊引下瀑布。牠受驚時會像合門一樣扣緊岩甲，外甲一旦裂開，連神殿檐角的風鈴都會跟著震動。',
  stage: stoneStage,
  battle: stoneBattle,
};

export default stone;
