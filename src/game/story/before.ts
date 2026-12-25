// 出發討伐：那隻首領的戰前對話沒看過就先演，再開打。第一戰和港口的「出發討伐」都從這裡走；再打一次、續打、練習直接開戰，不經過這裡。
import { type BattleRequest, requestBattle } from '../battle/request';
import { openCampaign } from '../campaign/store';
import type { Navigator } from '../shell/navigator';
import { openStory, storyIds, storySeen } from './flow';

/** 看完或略過都算看過，不再演。返回時不會經過對話：打完或離開直接回到出發的地方。 */
export async function openHunt(nav: Navigator, request: BattleRequest, campaign: Pick<ReturnType<typeof openCampaign>, 'save' | 'update'> = openCampaign()): Promise<void> {
  const { boss } = request.setup, id = 'before-' + boss;
  const fight = () => {
    requestBattle(request);
    if (nav.path.at(-1) === 'story') nav.replace('battle'); else nav.open('battle');
  };
  if (!storyIds().includes(id) || storySeen('before:' + boss, campaign)) return fight();
  const from = nav.path;
  try { await openStory(nav, id, { campaign, next: fight }); } catch (cause) {
    // 對話沒載到不擋路，下次出發再演。載入時已經去了別的畫面就算了。
    console.warn('戰前對話沒載到', cause);
    if (nav.path === from) fight();
  }
}
