import type { BossPackage } from '../../commissions';
import { frostBattle } from './battle';
import { frostStage } from './stage';

export default {
  id: 'frost',
  story: '永凍雪原的冰鏡會留下旅人走過的足跡。霜鏡九尾狐循著鏡中的倒影引路，遇上追兵便用冰尾將足跡一一封住。暴風雪停歇時，九條冰尾會把極光折成同一束冷光，照亮湖底沉睡的古道。',
  stage: frostStage,
  battle: frostBattle,
} satisfies BossPackage;
