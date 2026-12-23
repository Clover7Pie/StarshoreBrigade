import type { BossPackage } from '../../commissions';
import { crabBattle } from './battle';
import { crabStage } from './stage';

const crab: BossPackage = {
  id: 'crab',
  story: '赤礁淺灘退潮時，漁人把牠露出海面的甲殼認成礁石。漲潮後，巨蟹踏著湧浪離開礁穴，雙鉗能改變水流，將小船困在淺灘。牠的甲殼吸足海水後泛起赤光，撞出的兩道巨浪會在礁群中央合攏。',
  stage: crabStage,
  battle: crabBattle,
};

export default crab;
