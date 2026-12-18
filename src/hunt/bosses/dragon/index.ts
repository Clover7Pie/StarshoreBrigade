import type { BossPackage } from '../../commissions';
import { dragonBattle } from './battle';
import { dragonStage } from './stage';

const dragon: BossPackage = {
  id: 'dragon',
  story: '月冠白龍棲息在月冠海崖的洞穴。牠沿崖壁巡飛，翅尖捲起的氣流年復一年刻出岩上的霜痕。滿月時，額上的月冠能凝成一輪懸在海上的寒光。待月蝕降臨，光輪墜向崖下，海霧也會結成冰晶。',
  stage: dragonStage,
  battle: dragonBattle,
};

export default dragon;
