// 「開始冒險」要去哪裡：新玩家先看序章和巨蟹戰前對話，接著打教學戰，打贏之後才是港口。走到哪一步記在存檔的 scene。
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
  const fight = async () => {
    const { interrupted } = campaign.save;
    if (interrupted) {
      // 上次第一戰打到一半：從那一波接著打，讀不出來才重來。
      const at = nav.path, { dropHunt, pickUp } = await import('../battle/keeper'), left = pickUp(campaign.save);
      if (nav.path !== at) return;
      if (left && left !== 'broken') { requestBattle(left); return nav.open('battle'); }
      dropHunt(campaign, interrupted.trip);
    }
    requestBattle({ setup: { ...tutorialSetup(), autoFollow: settings.autoFollow } });
    if (nav.path.at(-1) === 'story') nav.replace('battle'); else nav.open('battle');
  };
  const tales = [['prologue', 'prologue'], ['before-crab', 'before:crab']] as const;
  /** 演下一段沒看過的，都看過就開打。 */
  const go = async (): Promise<void> => {
    const tale = tales.find(([id, event]) => !storySeen(event, campaign) && (id !== 'prologue' || campaign.save.scene === 'prologue'));
    if (tale?.[0] !== 'prologue' && campaign.save.scene === 'prologue') campaign.update(save => ({ save: { ...save, scene: 'tutorial' } }));
    if (!tale) return fight();
    // 接著的對話沒載到就直接開打，不要卡在演完的那一段。
    return openStory(nav, tale[0], { campaign, next: () => void go().catch(cause => { console.warn('下一段沒接上', cause); return fight(); }) });
  };
  await go();
}
