// 連線共鬥的戰場：把房間傳來的訊息接到同步規則和戰鬥畫面。整頁只架一次，每一場重複使用。
import './online.css';
import type { ArenaPlan, OpenArena } from '../../online/arena';
import { requestBattle } from '../battle/request';
import { beginHunt } from '../campaign/hunt';
import { isOpen } from '../campaign/road';
import type { Trip } from '../campaign/save';
import { openCampaign } from '../campaign/store';
import type { BattleSetup } from '../core';
import type { Stage } from '../stage/stage';
import { Crew } from './crew';
import type { Hud } from './hud';
import { OnlineMatch } from './match';
import type { Route } from './route';

/** 沒有畫面在演時，多久推進一次規則（毫秒）。 */
const beat = 250;

export function mountField(route: Route, stage: Stage, hud: Hud): OpenArena {
  let match: OnlineMatch | null = null, seen = false, last = performance.now();
  stage.onFrame(() => { seen = true; });
  // 切到背景或直拿時畫面停住，規則照走，隊友不必等這一端。
  setInterval(() => {
    const now = performance.now(), gap = now - last;
    last = now;
    if (!match) return;
    if (!seen && stage.paused) match.tick(gap, false);
    seen = false;
  }, beat);

  return (plan, report) => {
    const setup = setupOf(plan), crew = new Crew(plan.players.map((player, seat) => ({ ...player, costume: plan.seats[seat]!.costume })));
    const trip: Trip = { ...plan.trip, boss: setup.boss };
    if (plan.fresh) depart(trip);
    const mine: OnlineMatch = new OnlineMatch({
      setup, me: plan.me, host: plan.host, restoring: plan.restoring, paid: trip.paid,
      line: {
        command: (kind, indices, round) => report({ type: 'online-command', kind, indices, round }),
        applied: (seat, kind, indices) => { report({ type: 'online-applied', seat, kind, indices }); },
        rejected: (seat, round) => { report({ type: 'online-rejected', seat, round }); },
        wave: snapshot => { report({ type: 'online-wave', snapshot }); },
        dump: (to, dump) => { report({ type: 'online-dump', to, dump }); },
        over: over => { report({ type: 'online-over', over }); },
        finish: () => { report({ type: 'online-finish' }); },
      },
    });
    match = mine;
    const show = () => {
      requestBattle({ setup: mine.setup, online: { match: mine, crew, trip, saved: (trip, lasting) => { report({ type: 'online-saved', trip, lasting }); }, leave: () => { report({ type: 'online-leave' }); } } });
      void route.stand('battle');
    };
    hud.enter(); hud.waiting(plan.restoring);
    // 還在等戰況時先不進場，免得看到一場從頭打起的戰鬥。
    if (plan.restoring) void route.stand('online'); else show();
    mine.open();
    return {
      post(order) {
        if (order.type === 'online-apply') mine.receive(order.seat, order.kind, order.indices, order.round);
        else if (order.type === 'online-denied') mine.denied(order.round);
        else if (order.type === 'online-wave-host') mine.hear(order.snapshot);
        else if (order.type === 'online-dump-request') mine.supply(order.to);
        else if (order.type === 'online-pause') mine.pause(order.on);
        else if (order.type === 'online-proxy') mine.proxy(order.seats);
        else if (order.type === 'online-seats') crew.set(order.seats.map((player, seat) => ({ ...player, costume: plan.seats[seat]?.costume })));
        else if (mine.restoring && mine.restore(order.dump)) { hud.waiting(false); show(); }
      },
      focus: () => (document.activeElement as HTMLElement | null)?.blur(),
      close(moving) {
        mine.close();
        if (match === mine) match = null;
        hud.waiting(false);
        if (moving) return hud.freeze();
        hud.leave();
        void route.home();
      },
    };
  };
}

function setupOf({ boss, seed, seats }: ArenaPlan): BattleSetup {
  return { boss, seed, seats: seats.map(({ hero, weapon, passive }) => ({ hero, weapon, passive, cpu: false })) } as BattleSetup;
}
/** 出發過的首領記成看過。沒解鎖的首領可以跟著隊友打，但不算自己出發。 */
function depart(trip: Trip) {
  const campaign = openCampaign();
  if (isOpen(campaign.save, trip.boss)) campaign.update(save => ({ save: beginHunt(save, trip.boss, trip.id).save }));
}
