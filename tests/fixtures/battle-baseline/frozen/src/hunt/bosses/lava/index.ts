import type { BossPackage } from '../../commissions';
import { lavaBattle } from './battle';
import { lavaStage } from './stage';

const lava: BossPackage = {
  id: 'lava',
  story: '熔岩火山的黑岩冷卻後會留下結晶，炎蜥就伏在結晶堆裡等地熱回升。牠爬出岩縫時，背晶一顆顆點亮，坑道裡才聽得見沉重的腳步聲。遇到威脅，牠會把灼熱的岩屑甩出去，岩屑落地後還會爆開。當背甲被熱氣撐裂，熔岩會沿著脊背流遍牠的四肢。',
  stage: lavaStage,
  battle: lavaBattle,
};

export default lava;
