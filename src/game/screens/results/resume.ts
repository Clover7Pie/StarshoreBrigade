import { openCampaign } from '../../campaign/store';
import type { Navigator } from '../../shell/navigator';
import { playEvents, tried } from './flow';

/** 走進港口時，還有沒接過的待播事件就播。 */
export function resume(nav: Navigator) {
  const campaign = openCampaign();
  if (nav.path.at(-1) !== 'port' || campaign.save.pending.every(id => tried.has(id))) return;
  void playEvents(nav, undefined, campaign);
}
