// 「開始冒險」要去哪裡：新玩家先看序章，接著打教學戰，打贏之後才是港口。走到哪一步記在存檔的 scene。
import { requestBattle } from '../battle/request';
import { openCampaign } from '../campaign/store';
import type { Navigator } from '../shell/navigator';
import { settings } from '../shell/settings';
import { openStory, storySeen } from '../story/flow';
import { tutorialSetup, veteran } from './setup';

/** 中途關掉頁面，下次從同一步接著走。序章看完或略過就不再演。 */
export async function setOut(nav: Navigator): Promise<void> {
  const campaign = openCampaign(), { scene } = campaign.save;
  if (scene === 'port' || veteran(campaign.save)) return nav.open('port');
  const fight = () => {
    if (campaign.save.scene === 'prologue') campaign.update(save => ({ save: { ...save, scene: 'tutorial' } }));
    requestBattle({ setup: { ...tutorialSetup(), autoFollow: settings.autoFollow } });
    if (nav.path.at(-1) === 'story') nav.replace('battle'); else nav.open('battle');
  };
  if (scene === 'prologue' && !storySeen('prologue', campaign)) return openStory(nav, 'prologue', { campaign, next: fight });
  fight();
}
