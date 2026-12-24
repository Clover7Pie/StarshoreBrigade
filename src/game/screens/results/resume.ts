import { openCampaign } from '../../campaign/store';
import type { Navigator } from '../../shell/navigator';
import { playEvents, replayWanted, tried } from './flow';

/** 走進港口時，上次打完還有沒播完的事件就接著播。 */
export function resume(nav: Navigator) {
  const campaign = openCampaign();
  if (nav.path.at(-1) !== 'port' || !replayWanted() || campaign.save.pending.every(id => tried.has(id))) return;
  void playEvents(nav, undefined, campaign);
}
