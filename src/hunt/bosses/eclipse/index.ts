import type { BossPackage } from '../../commissions';
import { eclipseBattle } from './battle';
import { eclipseStage } from './stage';

const eclipse: BossPackage = {
  id: 'eclipse',
  story: '黯月荒原上的石碑刻著兩種影子。一個在烈日下逆著光奔跑，一個在月落前貼著地面低伏。守碑人用這些刻痕記錄蝕日魔狼的足跡。牠的黑焰燒過草原，灰燼卻聚在半空，隨牠轉身變成日輪或月輪。當雙輪相會，荒原會在一聲狼嚎後陷入全黑。',
  stage: eclipseStage,
  battle: eclipseBattle,
};

export default eclipse;
