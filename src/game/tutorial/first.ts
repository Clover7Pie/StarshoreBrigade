// 「開始冒險」要去哪裡：新玩家先看序章和巨蟹戰前對話，接著打教學戰，打贏之後才是港口。走到哪一步記在存檔的 scene。
import { requestBattle } from '../battle/request';
import { openCampaign } from '../campaign/store';
import type { Navigator } from '../shell/navigator';
import { settings } from '../shell/settings';
import { openHunt } from '../story/before';
import { openStory, storySeen } from '../story/flow';
import { tutorialSetup, veteran } from './setup';

/** 中途關掉頁面，下次從同一步接著走。序章看完或略過就不再演。 */
export async function setOut(nav: Navigator): Promise<void> {
  const campaign = openCampaign(), { scene, interrupted } = campaign.save;
  if (scene === 'port' || veteran(campaign.save)) return nav.open('port');
  if (interrupted) {
    // 上次第一戰打到一半：從那一波接著打，不再演對話；讀不出來才重來。
    const from = nav.path, { dropHunt, pickUp } = await import('../battle/keeper'), found = pickUp(campaign.save);
    if (nav.path !== from) return;
    if (found && found !== 'broken') { requestBattle(found); return nav.open('battle'); }
    dropHunt(campaign, interrupted.trip);
  }
  const first = () => {
    if (campaign.save.scene === 'prologue') campaign.update(save => ({ save: { ...save, scene: 'tutorial' } }));
    return openHunt(nav, { setup: { ...tutorialSetup(), autoFollow: settings.autoFollow } }, campaign);
  };
  if (scene === 'prologue' && !storySeen('prologue', campaign)) return openStory(nav, 'prologue', { campaign, next: () => void first() });
  return first();
}
