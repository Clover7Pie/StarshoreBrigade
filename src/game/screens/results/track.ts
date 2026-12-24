// 戰鬥那一邊的接口：進場時開一本帳，每一波結束交給它。
import { openCampaign } from '../../campaign/store';
import { beginHunt } from '../../campaign/hunt';
import { isOpen } from '../../campaign/road';
import type { Trip } from '../../campaign/save';
import type { BattleSetup, BattleState, HuntReport } from '../../core';
import { settleHunt, type Summary } from './data';
import { preload } from './art';
import { markReplay } from './flow';

type Campaign = Pick<ReturnType<typeof openCampaign>, 'save' | 'update'>;

/**
 * 一場討伐一本。「重試這波」沿用同一本；「再打一次」是新的一場，重新開一本。
 * 續打中斷的討伐時把原本的行程傳進來。
 */
export function trackHunt(setup: BattleSetup, { campaign = openCampaign(), resume, textures = 'full' }:
    { campaign?: Campaign; resume?: Trip; textures?: 'full' | 'small' } = {}) {
  preload(setup.seats.map(seat => seat.hero), textures);
  let trip: Trip = resume ?? { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), boss: setup.boss, paid: 0, won: false, skip: false };
  // 出發過的首領保持開放。試打用的首領還沒解鎖時不記，免得報錯擋住戰鬥。
  if (!resume && isOpen(campaign.save, setup.boss)) campaign.update(save => ({ save: beginHunt(save, setup.boss, trip.id).save }));
  return {
    get trip() { return trip; },
    /** 每一波的 `end` 都呼叫。打贏或有人倒下時回傳要顯示的內容。 */
    end(report: HuntReport, state: BattleState, me?: number): Summary | null {
      const { result } = campaign.update(save => settleHunt(save, { trip, report, state, setup, me }));
      trip = result.trip;
      // 打贏的當下就記下還有事件要播，停在結算畫面關掉頁面也接得回來。
      if (result.summary?.won) markReplay(campaign);
      return result.summary;
    },
  };
}
