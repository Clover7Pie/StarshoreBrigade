import type { BossPackage } from '../../commissions';
import { sandBattle } from './battle';
import { sandStage } from './stage';

const sand: BossPackage = {
  id: 'sand',
  story: '流沙遺跡的石柱每隔一夜就會露出不同的刻文。循著刻文尋路的人發現，帝蠍以三條尾刺挑開石板，將整座遺跡下的沙推往同一方向。牠甲殼上細小的金色刻痕原是古人標記水井的記號。風吹散地表的足跡時，那些刻痕還能映出埋在沙下的舊路。',
  stage: sandStage,
  battle: sandBattle,
};

export default sand;
