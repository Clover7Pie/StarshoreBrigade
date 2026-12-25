// 連線共鬥的戰場：在房間頁裡架起遊戲外殼，把房間傳來的訊息接到同步規則和戰鬥畫面。整頁只架一次，每一場重複使用。
import '../ui/ui.css';
import './online.css';
import type { ArenaPlan, OpenArena } from '../../online/arena';
import { audio } from '../audio';
import { requestBattle } from '../battle/request';
import { beginHunt } from '../campaign/hunt';
import { isOpen } from '../campaign/road';
import type { Trip } from '../campaign/save';
import { openCampaign } from '../campaign/store';
import type { BattleSetup } from '../core';
import { App } from '../shell/app';
import { missing3D, readDevice } from '../shell/device';
import { settings } from '../shell/settings';
import { html } from '../ui/dom';
import { mountIcons } from '../ui/icons';
import { Loading } from '../ui/loading';
import { watchOrientation } from '../ui/rotate';
import { watchScale } from '../ui/scale';
import { Crew } from './crew';
import { Hud } from './hud';
import { OnlineMatch } from './match';

/** 沒有畫面在演時，多久推進一次規則（毫秒）。 */
const beat = 250;

/** 這台裝置不能顯示戰場。訊息直接給玩家看。 */
export class FieldProblem extends Error { override name = 'FieldProblem'; }

/** box 是放戰場的地方；parts 是房間頁的聊天、投票和提示，開戰時移進遊戲介面，回房間時放回去。 */
export async function mountField(box: HTMLElement, parts: readonly HTMLElement[]): Promise<OpenArena> {
  if (missing3D()) throw new FieldProblem('這個瀏覽器不能顯示 3D 戰場，請更新瀏覽器或開啟硬體加速。');
  mountIcons();
  watchScale();
  const game = html('<main id="game"><canvas id="stage" aria-hidden="true"></canvas><div id="ui"></div></main>');
  const cover = html('<div id="loading" role="progressbar" aria-label="載入中" aria-valuemin="0" aria-valuemax="100"></div>');
  box.append(game, cover);
  const ui = game.querySelector<HTMLElement>('#ui')!, hud = new Hud(parts);
  // 比戰鬥畫面先接上，焦點在聊天和投票上時，按鍵不會同時拿去選牌。
  hud.listen();
  const device = { ...readDevice(), get calm() { return settings.calm; } };
  const app = new App(ui, game.querySelector('canvas')!, new Loading(cover), device), { nav, stage } = app;
  ui.append(hud.el);
  watchOrientation(device, blocked => { game.inert = blocked; if (blocked) stage.hold('portrait'); else stage.resume('portrait'); });
  // 所有按鈕共用一個按鍵聲。手牌不是按鈕，有自己的選牌聲。
  game.addEventListener('click', event => { if (event.target instanceof Element && event.target.closest('button')) audio.play('button'); }, { capture: true });
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { starshore: app });

  /** 畫面堆疊只留這一層。選單還開著時先收掉。 */
  let turn = 0;
  const only = async (id: string) => {
    const mine = ++turn;
    if (nav.path.length > 1) {
      const settled = new Promise<void>(done => { const off = nav.onChange(() => { off(); done(); }); });
      nav.backTo(nav.path[0]!);
      await settled;
    }
    if (mine === turn) nav.replace(id);
  };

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

  const open: OpenArena = (plan, report) => {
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
      void only('battle');
    };
    hud.enter(); hud.waiting(plan.restoring);
    stage.resume('room');
    // 還在等戰況時先不進場，免得看到一場從頭打起的戰鬥。
    if (plan.restoring) void only('online'); else show();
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
        audio.music(null);
        hud.leave();
        stage.hold('room');
        void only('online');
      },
    };
  };
  return open;
}

function setupOf({ boss, seed, seats }: ArenaPlan): BattleSetup {
  return { boss, seed, seats: seats.map(({ hero, weapon, passive }) => ({ hero, weapon, passive, cpu: false })) } as BattleSetup;
}
/** 出發過的首領記成看過。沒解鎖的首領可以跟著隊友打，但不算自己出發。 */
function depart(trip: Trip) {
  const campaign = openCampaign();
  if (isOpen(campaign.save, trip.boss)) campaign.update(save => ({ save: beginHunt(save, trip.boss, trip.id).save }));
}
