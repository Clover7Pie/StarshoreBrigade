import type { BossPackage } from '../../commissions';
import { forestBattle } from './battle';
import { forestStage } from './stage';

const forest: BossPackage = {
  id: 'forest',
  story: '遠古森林的樵夫以巨鹿角上的枝葉辨認季節。牠踏過倒木時，苔蘚會重新長回樹皮，角間積存的露水則沿著藤蔓滴下。遇到危險，巨鹿會把種子撒在四周，只要有人踩碎種皮，藤根便將養分送回牠身上。到了枝葉最茂密的時候，牠的鹿角足以擋住整片林間的光。',
  stage: forestStage,
  battle: forestBattle,
};

export default forest;
