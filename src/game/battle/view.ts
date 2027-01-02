import './battle.css';
import { type Battle, type Command, createBattle, describeRefusal, resumeBattle, type SeatMove } from '../core';
import { html, icon } from '../ui/dom';
import type { ScreenContext, ScreenView } from '../shell/types';
import { Actions } from './actions';
import { AidBook, type AidPreview } from './aid';
import { Banner } from './banner';
import { BossBar } from './boss-bar';
import { audio, battleMusic, bossSounds, cueSounds, type Note } from '../audio';
import { debugging } from './debug';
import { Explain } from './explain';
import { bosses, heroes, standing } from './facts';
import { Hand } from './hand';
import { footGap } from './layout';
import { Mates } from './mates';
import { PairBook } from './pairs';
import { Rail } from './rail';
import { rehearse } from './rehearsal';
import { openCampaign } from '../campaign/store';
import type { Summary } from '../screens/results/data';
import { practiceCampaign } from '../screens/results/flow';
import { trackHunt } from '../screens/results/track';
import { showResults } from '../screens/results/view';
import { keepOpening } from '../screens/trial/record';
import { settings } from '../shell/settings';
import { admit, dropHunt, enteredWith, keepHunt } from './keeper';
import { Pause } from './pause';
import { startCoach } from '../tutorial/start';
import { Tempo } from './tempo';
import { type BattleRequest, requestedBattle } from './request';
import { Rescue } from './rescue';
import { BattleSession, type Cue, type End } from './session';
import { blastIn } from './show/bombs';
import { loadCast } from './show/cast';
import { battleOf } from '../bosses/battle';
import { TouchNote, Whisper } from './whisper';
import { flowOf } from './show/flow';
import { Web, webOf } from './show/web';
import type { News } from './show/scenes';
import { Crewmates } from '../online/mates';
import { showCrewResults } from '../online/results';
import { defaultCostume } from '../campaign/save';

/** 每格花在預先試算配對的時間（毫秒）。留大半格給畫面。 */
const thinking = 5;
/** 開波時牌飛進來的時間（毫秒）。點一下就跳過。首領登場演完之後，牌也要這麼久才收得到手上。 */
const castTime = 900, dealTime = 480;
/** 大場面演完，介面滑回來要多久（毫秒）。 */
const backTime = 300;
/** 只剩電腦在等援護時，停下來讓玩家選的時間（毫秒）。沒選就照電腦原本的做法。 */
const askTime = 8000;
/** 離開援護選牌後多久才收下一個操作（毫秒），擋住連點。 */
const quietTime = 450;
/** 連數留在場上最久多久，毫秒。和 words.ts 的 combo 一致。 */
const comboTime = 1100;
/** 大招特寫結束後多久才收操作（毫秒）。這段時間又點了，就從最後一下重新等，和按鈕的連點防護一樣久。 */
const deafTime = 300, tapTime = 600, startTime = 200;
/** 分出勝負後，讓人看清楚多久才蓋上結算（毫秒）。勝利從大字演完起算，倒下從扣血起算；後面是點一下催它時最少多久。 */
const savor = { won: [700, 150], lost: [1700, 500] } as const;
/** 連線時一席能出的招。 */
const moves: ReadonlySet<Command['kind']> = new Set<SeatMove['kind']>(['pair', 'aid', 'active', 'ward', 'finish', 'settle', 'continue']);

/** 每次寫入都回報有沒有真的存下來。 */
function watchSaves(campaign: ReturnType<typeof openCampaign>, tell: (lasting: boolean) => void): Pick<ReturnType<typeof openCampaign>, 'save' | 'update'> {
  return { get save() { return campaign.save; }, update: change => { const done = campaign.update(change); tell(!done.problem); return done; } };
}

/** 單人的戰況：續打或從頭開始。1P 也能交給電腦，才接手得了任何一席。 */
function soloBattle({ setup, resume, pinFollow }: Pick<BattleRequest, 'setup' | 'resume' | 'pinFollow'>): Battle {
  const follow = pinFollow ? setup.autoFollow : settings.autoFollow, resumed = resume ? resumeBattle(resume).battle : null;
  const battle = resumed ?? createBattle({ ...setup, autoFollow: follow, freeControl: true });
  if (resumed && !pinFollow) resumed.command({ kind: 'auto-follow', on: settings.autoFollow });
  // 同一時間只操作一席：續打時以存下的操作者為準，多出來的手動席位交給電腦。
  for (const other of battle.state().manualSeats.slice(1)) battle.command({ kind: 'delegate', seat: other });
  return battle;
}

export async function openBattle({ nav, stage, device, scope, layer }: ScreenContext): Promise<ScreenView> {
  let booked = requestedBattle();
  // 只在測試站佈置練習戰。仍走相同的開局、存檔和續打流程，免畫出立即拆掉的第一場。
  if (import.meta.env.STARSHORE_TEST_REHEARSAL && debugging() && booked.practice && !booked.online && !booked.resume && !booked.tutorial) {
    const seed = window as Window & { initialRehearsal?: Parameters<typeof rehearse>[2] };
    if (seed.initialRehearsal) {
      rehearse(booked.setup, soloBattle(booked), seed.initialRehearsal);
      delete seed.initialRehearsal;
      booked = requestedBattle();
    }
  }
  const online = booked.online ?? null;
  const match = online ? { ...booked, setup: online.match.setup, trip: online.trip } : admit(booked, booked.practice ? null : openCampaign());
  // 這一場已經打完或放棄了，瀏覽器的下一頁又走進來：回港口，不從頭開一場新的。
  if (!match) { nav.backTo('port'); return { el: document.createElement('div') }; }
  /** 這一場的收穫有沒有真的寫進存檔。 */
  let stored = true;
  const { setup, resume, practice, tutorial, trip, pinFollow } = match, { boss } = setup, crew = setup.seats.length, { textures } = device;
  // 出發就開一本帳，每一波結束記一次，重試沿用同一本。
  const campaign = practice ? practiceCampaign() : online ? watchSaves(openCampaign(), lasting => { stored = lasting; }) : openCampaign(), ledger = trackHunt(setup, { campaign, textures, resume: trip });
  /** 這一場有教學，原本的第一次提示就不出現。連線時不教，也不提示。 */
  const lessons = !online && (!practice || !!tutorial), coached = lessons || !!online;
  // 連線時戰況會整份換掉，一律從 core() 拿現在的。
  const session = online?.match.session ?? new BattleSession(soloBattle({ setup, resume, pinFollow })), core = () => session.battle;
  let seat = online?.match.me ?? core().state().manualSeats[0] ?? 0;
  const book = new PairBook(session, seat), aidBook = new AidBook(session, setup);
  /** 連線時叫玩家的名字，同隊可能有兩個同樣的角色。 */
  const nameOf = (id: number) => online ? online.crew.name(id) : heroes[setup.seats[id]!.hero].name;
  const el = html(`<div class="battle${online ? ' online' : ''}"><div class="tray"></div>
    <div class="tools aux"><button class="plate" data-act="hint" aria-label="提示一組好配對">${icon('hint')}</button></div>
    <p class="note ask" hidden></p><p class="note toast" hidden></p><p class="sr" role="status"></p><i class="probe"></i></div>`);
  const find = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const toast = find('.toast'), ask = find('.ask'), status = find('.sr'), tray = find('.tray'), probe = find('.probe');

  const noticeTime = 1800;
  let toastTimer = 0;
  const say = (text: string) => { if (status.textContent !== text) status.textContent = text; };
  const notice = (text: string, spoken = text) => {
    whisper.hide();
    toast.textContent = text; toast.hidden = false;
    say(spoken);
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.hidden = true; hand.dirty = true; }, noticeTime);
    // 選著牌時提示框會先收起來，夥伴還是等這句說完再開口。
    yielding = noticeTime;
  };

  // 首領的特殊打法，第一次遇到時由夥伴說一句。說過的記在存檔。
  const told = (id: string) => `boss:${boss}:${id}`;
  const { mechanic } = battleOf(boss);
  /** 自己這一招演完、或剛說完為什麼不行，夥伴還要等多久才能說，毫秒。 */
  let yielding = 0, mooned = 0;
  const knows = (id: string) => campaign.save.hints.includes(told(id));
  const whisper = new Whisper(mechanic?.tips ?? [], setup.seats.map(({ hero }) => hero), {
    knows,
    learned: id => { campaign.update(save => ({ save: { ...save, hints: [...new Set([...save.hints, told(id)])] } })); },
    // 預覽正開著就接在後面，不把剛寫的連數和帶動蓋掉
  }, text => say(spoken ? `${status.textContent}。${text}` : text)), touch = new TouchNote(mechanic?.touch ?? [], whisper, knows);

  /** 真的下指令。連線時由同步的那一層排進房主的順序。 */
  const perform = (command: Command): boolean => {
    if (!online) return session.command(command);
    const { match } = online;
    return command.kind === 'next' ? match.next() : command.kind === 'retry' ? match.retry() : moves.has(command.kind) && match.play(command as SeatMove);
  };
  /** 牌和隊友的牌用絲連著的首領。 */
  const web = webOf(boss) ? new Web(setup, session, () => seat, nameOf, say) : null;
  const hand = new Hand(session, book, seat, { boss, notice, web, touched: () => { idle = 0; }, send: perform });
  // 首領和角色在載入畫面還蓋著的時候就上場，揭開時已經站好。
  const { voice } = battleOf(boss), sing = (notes: readonly Note[] = []) => { for (const note of notes) audio.play(note.name, note); };
  const news: News = {
    noise: what => { if (what === 'core') audio.play('phase'); else for (const note of bossSounds(boss, what === 'attack' ? form : what)) audio.play(note.name, note); },
    // 外觀、天色、血條上的名稱、聲音和音樂在同一刻換。
    evolved: to => { form = to; hand.dirty = true; audio.play('phase'); sing(voice?.evolve?.(to)); audio.music(battleMusic(to, boss)); },
    turned: moon => sing(voice?.sky?.(moon)),
    moon: (what, mine) => { for (const note of mechanic?.moon?.sounds[what] ?? []) audio.play(note.name, { ...note, level: (note.level ?? 1) * (mine ? 1 : .7) }); },
    beaten: () => audio.music(null),
    lament: () => sing(voice?.last?.notes),
    won: () => audio.music('victory'),
    ended: () => campaign.save.story.includes('ending'),
  };
  const actors = await loadCast({ stage, scope, layer, setup, session, me: seat, news, nameOf, ...online ? { costumes: setup.seats.map((_, id) => online.crew.list[id]?.costume ?? defaultCostume) } : {} }), rail = new Rail(setup, web), banner = new Banner(setup);
  const explain = new Explain(say, () => { hand.dirty = true; });
  const foe = new BossBar(boss, crew, open => { if (online) return; if (open) session.hold('deck'); else session.resume('deck'); });
  explain.attach(foe.el.querySelector<HTMLElement>('.foe-next')!, () => foe.told());
  explain.attach(foe.sky.el, () => foe.sky.told());
  const send = (command: Command) => {
    const refused = core().refusal(command);
    if (perform(command)) { hand.dirty = true; return true; }
    notice(online?.match.paused ? '等大家回來再繼續' : describeRefusal(refused ?? 'busy'));
    return false;
  };

  // ── 援護 ──
  const rescue = new Rescue(session, aidBook, { boss, web, cut: id => cut(id), changed: () => { hand.dirty = true; idle = 0; } });
  /** 這一席在等援護。已經在幫別人選牌時，其他人仍算在求援。 */
  const needy = (id: number) => (!online || id === seat) && aidBook.needs(id);
  /** 只剩電腦隊友在等援護，由玩家決定要斬還是保留。 */
  const deciding = () => core().refusal({ kind: 'keep-aid' }) === null && setup.seats.some((_, id) => needy(id));
  /** 核心正停下來等玩家選援護的牌。 */
  const aiming = () => online ? aimed !== null : core().refusal({ kind: 'keep-aid' }) === 'aid-busy';
  /**
   * 讓核心停下來等 target 選牌，null 是不等了。核心的 aim 是開關，同一席再下一次會關掉，
   * 所以一律從這裡下，先確定現在是開著還是關著。
   */
  const aimAt = (target: number | null): boolean => {
    // 連線時選牌只是自己這邊的事，隊友不用停下來等。
    if (online) {
      const refused = target === null ? null : core().refusal({ kind: 'aim', seat: target });
      aimed = refused ? null : target;
      if (refused) notice(describeRefusal(refused));
      return !refused;
    }
    if (!aiming()) aimed = null;
    if (aimed === target) return true;
    if (aimed !== null) session.command({ kind: 'aim', seat: aimed });
    aimed = null;
    if (target === null) return true;
    if (!send({ kind: 'aim', seat: target })) return false;
    aimed = target;
    return true;
  };
  /** 收掉選牌畫面，不改戰況。剛收掉的一小段時間不收操作，手指還在連點也不會按到別的。 */
  const closeRescue = () => {
    const inside = rescue.el.contains(document.activeElement);
    rescue.close();
    quiet = quietTime; hand.dirty = true;
    if (inside && keyboard) mates.focus(aided);
  };
  const cancelRescue = () => {
    const { seat: target } = rescue;
    if (target === null) return;
    aimAt(null);
    closeRescue();
    say('取消援護，沒有出招');
  };
  const openRescue = (target: number) => {
    tempo.stop();
    if (rescue.seat === target) return cancelRescue();
    hand.abort(); hand.picker.clear();
    if (!aimAt(target)) { if (rescue.seat !== null) closeRescue(); return; }
    aided = target; toast.hidden = true;
    rescue.open(target, nameOf(target));
    say(target === seat ? '選一張牌，請隊友斬掉' : `選一張牌，幫${nameOf(target)}斬掉`);
    if (keyboard) { rescue.render(); rescue.focus(); }
  };
  const cut = (id: number) => {
    const { seat: target } = rescue;
    if (target === null || !send({ kind: 'aid', seat: target, indices: [rescue.index(id)] })) return;
    closeRescue();
  };
  /** 要幫誰：自己優先，再來是會扣最多血的隊友。 */
  const neediest = () => {
    const found = setup.seats.map((_, id) => id).filter(needy), cost = (id: number) => { const { loss, markLoss } = standing(setup, session.shown, id); return id === seat ? Infinity : loss + markLoss; };
    return found.sort((a, b) => cost(b) - cost(a))[0];
  };
  const pressAid = () => {
    tempo.stop();
    if (rescue.seat !== null) return cancelRescue();
    const target = neediest();
    if (target !== undefined) return openRescue(target);
    const why = setup.seats.map((_, id) => core().refusal({ kind: 'aim', seat: id }));
    notice(why.includes('aid-used') || !core().state().aid ? '這場的援護已經用掉了' : why.includes('no-helper') ? '還沒有人守住，不能援護' : '現在沒有人需要援護');
  };

  // ── 接手 ──
  const operate = (next: number) => {
    if (next === seat || !session.shown.boss) return;
    tempo.stop();
    hand.abort(); hand.picker.clear();
    // 先接手再交出，中間不推進時間，兩席不會同時沒人管。
    if (!send({ kind: 'takeover', seat: next })) return;
    const before = seat;
    session.command({ kind: 'delegate', seat: before });
    seat = next;
    book.take(next); hand.take(next); mates.swap(before, next);
    wantHint = false;
    notice(`換你操作${nameOf(next)}`, `換你操作${nameOf(next)}，${nameOf(before)}交給電腦`);
    hand.dirty = true;
  };
  const aidFirst = () => { if (rescue.seat === null) return false; notice('先斬一張，或按返回'); return true; };
  const mates = online ? new Crewmates(setup, seat, online.crew, told => { explain.peek(told); }) : new Mates(setup, seat, { aid: openRescue, take: next => { if (!aidFirst()) operate(next); }, notice });

  const actions = new Actions(session, setup, { follower: online ? !online.match.host : false, send: command => { if (send(command)) render(); }, aid: () => { explain.hide(); pressAid(); }, cut: () => { if (rescue.pick !== null) cut(rescue.pick); } }, explain);
  // ── 節奏：倍速、自動、暫停 ──
  const clearHands = () => { hand.abort(); hand.picker.clear(); cancelRescue(); explain.hide(); whisper.hide(); toast.hidden = true; wantHint = false; };
  const tempo: Tempo = new Tempo(session, {
    seat: () => seat, clear: clearHands, notice: text => notice(text), changed: () => { hand.dirty = true; },
    pause: byKeyboard => { hand.abort(); explain.hide(); pause.open(byKeyboard); },
  }, { auto: !online && !(practice && tutorial), online: !!online, unlocked: campaign.save[boss].wins > 0 });
  /** 分出勝負時，連消最多的那一手留給工坊試劍；每波的回報不帶這一手，要另外跟核心要。練習場不算。 */
  const hold = () => { if (!practice && !online) keepOpening(session.battle.report('finish')); };
  const pause = new Pause(nav, session, {
    title: () => `${bosses[boss].name}　第 ${session.shown.wave} 波`,
    clear: () => { tempo.stop(); clearHands(); },
    practice: !!practice,
    online: online && { host: online.match.host, retry: () => { if (!online.match.retry()) notice('現在不能重試'); }, leave: () => online.leave() },
    missed: entry => { if (ledger.end(entry.report, core().state(), seat)) hold(); },
    // 自己說不打了，或倒下之後沒有重試，這一場就結束。打到一半按上一頁走掉的留著，港口會問。
    gone: quit => { if (!online && (quit || summary && !summary.won)) dropHunt(campaign, ledger.trip); },
    closed: byKeyboard => { hand.dirty = true; if (byKeyboard) tempo.el.querySelector<HTMLElement>('[data-act=pause]')!.focus({ preventScroll: true }); },
  });
  const keep = () => { if (!online) keepHunt(campaign, ledger.trip, session.shown.wave, session.battle.checkpoint(), seat); };

  el.prepend(actors.el);
  tray.after(foe.el, banner.el, mates.el, rail.el, hand.el, actors.over, rescue.el, tempo.veil, actions.el, tempo.el);
  if (web) { web.aiding = () => rescue.seat; web.words = actors.words; actors.counted = entry => web.counts(entry); tray.after(web.lines); mates.el.after(web.over); el.classList.toggle('webbed', crew > 1); }
  toast.after(explain.el, touch.el, whisper.el);
  el.classList.toggle('alone', crew < 2); el.classList.toggle('bare', actors.bare); el.classList.toggle('opening', actors.bare);

  // 首領外觀的階段：出招當波看這一招，結算換階後看下一招。
  let form = session.shown.attack.form, ended = false, cast = 0, idle = 0, wantHint = false, spoken: AidPreview | null = null, taught = coached;
  stage.phase(form, 0);
  // 援護：剩多久要決定、這次已經問過、離開選牌後的空檔、已經提醒過求援的席位。
  let askLeft = askTime, asked = false, quiet = 0, coming = 0, before = '', aided = -1, aimed: number | null = null, called = new Set<number>(), introduced = coached, keyboard = false, deaf = 0;
  const later: ReturnType<typeof cueSounds> = [];
  /** 這一波分出勝負了，等演完要蓋上的結算；過了多久、有沒有點一下催它。 */
  let summary: Summary | null = null, sheet: ReturnType<typeof showResults> | null = null, seen = 0, rushed = false;
  /** 在哪一波倒下、連續幾次。 */
  const fell = { wave: 0, times: 0 };
  /** 每格看一次能不能蓋上結算。 */
  const conclude = (gap: number) => {
    // 玩家正在看首領的牌陣，等關掉再說。
    if (!summary || sheet || foe.showing || actors.bare || actors.starring || summary.won && !actors.won) return;
    const [calmly, hurried] = savor[summary.won ? 'won' : 'lost'];
    if ((seen += gap) < (rushed ? hurried : calmly)) return;
    explain.hide(); whisper.hide(); toast.hidden = true; actors.yield();
    if (!summary.won) { fell.times = fell.wave === summary.wave ? fell.times + 1 : 1; fell.wave = summary.wave; }
    if (online) sheet = showCrewResults(el, summary, { crew: online.crew, setup, host: online.match.host, stored, textures, retry: () => send({ kind: 'retry' }), finish: () => online.match.finish() });
    else sheet = showResults(el, summary, { nav, setup, campaign, textures, practice, falls: fell.times, retry: () => { send({ kind: 'retry' }); } });
  };

  /** 手牌排成三排、戰場剩很矮。照場地量好的那一刻，一波裡不變。 */
  let low = false;
  /** 「下一招」和戰況列之間放不下夥伴的話（最矮的手機排三排牌）：改說在橫條那一格，`high` 是那一格的上緣。 */
  let cramped = false, high = 0;
  /** 夥伴說得了話。擠的時候，那一格有「跳過第四階」或全隊橫條就先不說，等有空位再說。 */
  const roomy = () => !(cramped && banner.el.childElementCount > 0);
  const seatWhisper = () => { whisper.el.style.top = (cramped ? high : hand.layout.rail - 54) + 'px'; };
  const measure = () => {
    if (!el.isConnected || !el.clientWidth) return;
    const { paddingTop, paddingLeft, paddingRight, paddingBottom } = getComputedStyle(probe);
    const frame = { width: el.clientWidth, height: el.clientHeight, left: parseFloat(paddingLeft), right: parseFloat(paddingRight), bottom: parseFloat(paddingBottom) };
    hand.fit(frame); rescue.fit(frame);
    const { layout } = hand;
    if (low !== (low = layout.rows > 2)) hand.dirty = true;
    high = parseFloat(paddingTop) + 50; cramped = layout.rail - high - 38 < 30;
    el.classList.toggle('cramped', cramped);
    tempo.veil.style.cssText = `left:${frame.left}px;top:${layout.y - 6}px;width:${layout.right - frame.left}px;height:${layout.h + 12}px`;
    // 場景的地面跟著手牌區的上緣走，角色才會站在沙灘上。
    const ground = (hand.layout.rail - footGap) / el.clientHeight;
    stage.footing(ground);
    actors.place(ground);
    mates.fit(hand.layout.rail - parseFloat(paddingTop));
    web?.fit(mates.el, hand.layout.rail);
    // 聊天和投票的牌子要留在戰況列上面，不蓋到手牌。
    if (online) el.closest<HTMLElement>('#ui')?.style.setProperty('--rail', hand.layout.rail + 'px');
    tray.style.cssText = `top:${hand.layout.rail}px;width:${hand.layout.right + 12}px`;
    toast.style.top = ask.style.top = explain.el.style.top = hand.layout.rail - 38 + 'px';
    seatWhisper();
    touch.el.style.top = hand.layout.rail - 32 + 'px';
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(el);

  const skipCast = () => { if (session.holding('cast')) { cast = 0; session.resume('cast'); hand.settled(); hand.dirty = true; } };
  const results = (cue: Extract<Cue, { kind: 'end' }>) => {
    const { shown } = session, fallen = shown.rows.filter(row => !row.health).length, { loss, extraLoss } = shown.rows[seat]!, blast = extraLoss ? blastIn(boss) : undefined;
    // 框內守住、只被留著的標記炸到的，說清楚是哪來的。
    const text = !shown.boss ? '討伐成功！' : fallen ? '有人倒下了' : loss ? blast && loss === extraLoss ? `${blast.name}炸傷 −${loss}` : mechanic?.moon && loss === shown.roarLoss ? `月亮砸傷 −${loss}` : `受傷 −${loss}` : '守住了！';
    ended = true;
    // 打倒的大字和音樂由最後一擊的演出放；有人倒下時，戰場上會一直寫著是誰。
    if (shown.boss && !fallen) actors.shout(text, !fallen && !loss ? 'good' : 'bad');
    say(`第 ${cue.entry.report.wave} 波結束，${text}。首領剩 ${shown.boss} 血`);
    if (!shown.boss) session.hold('won');
    // 分出勝負就停下自動，結算上的「重試這波」回到手動。
    if (!shown.boss || fallen) tempo.stop();
    settle(cue.entry);
  };
  /** 記帳。有人贏了或倒下，summary 就是要蓋上的結算。 */
  const settle = ({ report }: End) => {
    summary = ledger.end(report, core().state(), seat); seen = 0; rushed = false;
    online?.saved(ledger.trip, stored);
    if (summary) hold();
  };
  if (online) {
    online.match.missed = entry => settle(entry);
    // 戰況整份換掉：場上、手牌和按鈕都照現在的重擺，做到一半的操作收掉。
    session.onSync(() => {
      const { shown } = session;
      if (rescue.seat !== null) closeRescue();
      aimed = null; quiet = cast = 0; wantHint = false; explain.hide(); banner.credit(-1);
      ended = shown.phase === 'end'; later.length = 0;
      if (!ended) { summary = null; sheet?.dispose(); sheet = null; session.resume('won'); }
      else if (!shown.boss) session.hold('won');
      form = ended && core().refusal({ kind: 'next' }) === null ? shown.next.form : shown.attack.form;
      actors.sync(); web?.sync(); hand.sync();
      if (shown.boss) audio.music(battleMusic(form, boss));
      hand.dirty = true;
    });
    online.crew.on(() => { hand.dirty = true; });
  }

  session.on(cue => {
    // 特寫蓋住戰場時，同一刻打中的聲音等畫面回來再放。
    const evolving = cue.kind === 'step' && cue.step.kind === 'evolve' ? cue.step.to : null, sounds = evolving !== null || mechanic?.moon && cue.kind === 'step' && cue.step.kind === 'roar' ? [] : cueSounds(cue, seat);
    // 月亮裂開、碎掉的那一刻，夥伴的泡泡不蓋著。
    const moon = cue.kind === 'step' && (cue.step.kind === 'hit' || cue.step.kind === 'pursuit') ? cue.step.moon : null;
    if (moon && mechanic?.moon) { whisper.hide(); toast.hidden = true; mooned = noticeTime; say(moon.kind === 'break' ? `${moon.by}打碎了月亮` : `${moon.by}打裂了月亮，再一個人就能打碎`); }
    if (actors.starring) later.push(...sounds); else for (const sound of sounds) audio.play(sound.name, sound);
    if (cue.kind === 'wave') audio.music(battleMusic(cue.entry.state.attack.form, boss));
    // 開始出招了，提示就收起來，不壓到連數。
    if (cue.kind === 'act' && cue.entry.seat === seat) { toast.hidden = true; whisper.hide(); }
    web?.cue(cue);
    hand.cue(cue);
    // 這一波的牌要多排一排或少排一排：場地、頭像跟著新的高度。
    if (cue.kind === 'wave' && hand.layout.rows > 2 !== low) measure();
    if (cue.kind === 'step' && cue.entry.type === 'move') banner.credit(cue.entry.act === 'aid' ? cue.entry.by : cue.entry.seat); else if (cue.kind === 'wave') banner.credit(-1);
    actors.cue(cue);
    if (cue.kind === 'step' && cue.step.kind === 'shift' && cue.entry.type === 'move' && cue.entry.seat === seat && hand.flowed) actors.flow(flowOf(boss)!.name, cue.entry.steps.filter(step => step.kind === 'hit').length);
    if (cue.kind === 'wave' && cue.entry.retry) tempo.stop();
    if (cue.kind === 'wave' || cue.kind === 'act' && cue.entry.act === 'active') keep();
    if (cue.kind === 'wave') {
      const { state } = cue.entry;
      summary = null; sheet?.dispose(); sheet = null;
      form = state.attack.form; ended = false; wantHint = false; cast = actors.opening ? Infinity : device.calm ? 200 : castTime;
      say(`第 ${state.wave} 波，${bosses[boss].name}${state.attack.title}，你有 ${state.rows[seat]!.hand.length} 張牌${foe.sky.announce(state)}`);
    } else if (cue.kind === 'end') results(cue);
    else if (evolving !== null) say(`${bosses[boss].name}第 ${evolving + 1} 階，${bosses[boss].forms[evolving]!}`);
    else if (cue.kind === 'rest' && cue.entry.seat === seat) {
      const hits = cue.entry.steps.filter(step => step.kind === 'hit').length, now = standing(setup, session.shown, seat);
      if (hits) say(`${hits} 連，${now.safe ? '守住了' : `還差 ${now.outside} 張守住`}。${hand.flowed ? `${flowOf(boss)!.name}把 ${hand.flowed.count} 張牌往${hand.flowed.way < 0 ? '左' : '右'}帶了一格。` : ''}${web?.after ? web.after + '。' : ''}首領剩 ${session.shown.boss} 血`);
    } else if (cue.kind === 'act' && cue.entry.act === 'aid') notice(`${nameOf(cue.entry.by)}幫${nameOf(cue.entry.seat)}斬了一張`);
    else if (cue.kind === 'act' && cue.entry.seat === seat && (cue.entry.act === 'active' || cue.entry.act === 'ward')) { if (!actors.starring) actors.shout(`${cue.entry.name}！`, 'good'); say(`發動${cue.entry.name}`); }
    hand.dirty = true;
  });

  // 要在 session.start() 之前接上，才聽得到第一波。
  const coach = lessons ? startCoach({ el, setup, session, book, hand, rescue, aidBook, get seat() { return seat; }, get auto() { return tempo.running; } }, campaign, { device }) : null;

  const giveHint = () => {
    const best = book.best();
    if (best === undefined) return;
    wantHint = false;
    if (!best) return notice(book.open ? '沒有能配的牌' : '等這一招播完');
    const cards = session.battle.state().rows[seat]!.hand;
    hand.hint = [cards[best[0]]!.id, cards[best[1]]!.id];
    if (hand.picker.pick !== hand.hint[0]) { hand.picker.clear(); hand.picker.tap(hand.hint[0]); }
    hand.dirty = true;
  };
  find('[data-act=hint]').onclick = () => { if (aidFirst()) return; tempo.stop(); if (book.open) { wantHint = true; giveHint(); } else notice('現在不用配牌'); };

  const render = () => {
    hand.render();
    rescue.render();
    const helping = rescue.seat, whose = helping ?? seat;
    const { shown } = session, now = standing(setup, shown, whose), { pick, target } = hand.picker, cards = session.battle.state().rows[seat]!.hand;
    const at = (id: number) => cards.findIndex(card => card.id === id);
    const plan: AidPreview | null = helping !== null ? rescue.plan : pick !== null && target !== null && book.open ? book.read(at(pick), at(target)) : null;
    if (plan || pick !== null) toast.hidden = true;
    rail.render(shown, whose, now, hand.layout, plan, helping !== null);
    if (plan !== spoken) { spoken = plan; if (plan) say(Rail.describe(boss, plan, web?.said(whose, plan), shown.rows[whose]!.health)); }
    foe.render(shown, form, low);
    banner.render(shown, seat, mooned > 0);
    actors.render(shown, seat);
    const needs = new Set(setup.seats.map((_, id) => id).filter(needy)), keep = deciding();
    mates.render({ state: shown, needs, acting: session.acting, aiding: helping });
    web?.render({ state: shown, seat: whose, helping: helping !== null, layout: helping !== null ? rescue.layout : hand.layout, hand: helping !== null ? core().state().rows[helping]!.hand : shown.rows[seat]!.hand, pick: helping !== null ? null : pick, plan });
    mates.el.inert = ended && !shown.boss;
    announce(needs);
    // 換階演完還有一小段不收操作，等真的按得下去，「下一波」才出來。
    actions.render(shown, seat, now, ended, { open: helping !== null, picked: rescue.pick !== null, wanted: needs.size > 0, keep }, quiet > 0 || actors.changing || ended && deaf > 0);
    // 提問只有一句，選牌時說怎麼斬，等玩家決定時說還剩幾秒。
    const line = helping !== null ? rescue.pick !== null ? '再點一次，或按「斬！」' : helping === seat ? '選一張，請隊友斬掉' : `選一張，幫${nameOf(helping)}斬掉`
      : session.holding('ask') ? `要援護嗎？${Math.ceil(askLeft / 1000)} 秒後電腦自己選` : choosing() && pick === null ? '追擊：補一刀就收招　繼續：再配一對，不追擊' : '';
    // 同一個位置一次只放一句：玩家正在查的說明最優先。選著牌時沒有追擊的提問，夥伴可以說；放下牌就換回提問。
    if (explain.showing) toast.hidden = true;
    if (whisper.showing && (explain.showing || helping !== null || session.holding('ask') || choosing() && pick === null)) whisper.hide();
    ask.hidden = !line || !toast.hidden || explain.showing || whisper.showing;
    if (ask.textContent !== line) ask.textContent = line;
    touch.render(helping === null && pick !== null ? cards[at(pick)] ?? null : null, session.battle.state(), seat, toast.hidden && ask.hidden && !explain.showing && !coach?.guide.showing && roomy());
    hand.el.hidden = helping !== null;
    hand.el.inert = ended || quiet > 0 || tempo.running;
    el.classList.toggle('auto', tempo.running);
    el.classList.toggle('aiding', helping !== null);
    // 打贏了就沒有下一招，也不用再守。
    el.classList.toggle('won', actors.won);
    el.dataset.state = ended ? 'end' : session.holding('cast') ? 'cast' : book.open ? 'pick' : 'wait';
    find('[data-act=hint]').classList.toggle('call', el.dataset.state === 'pick' && idle > 9000 && pick === null);
  };

  /** 第一對就守住了，等玩家選追擊或繼續配對。 */
  const choosing = () => { const { follow, continue: more } = core().options(seat); return follow === null && more === null; };
  /** 有隊友開始求援：每次都唸出來，第一次另外教怎麼幫。 */
  const announce = (needs: Set<number>) => {
    for (const id of needs) if (id !== seat && !called.has(id) && rescue.seat === null) {
      const text = `${nameOf(id)}求援`;
      if (introduced) say(text + '，點頭像可以幫忙斬一張'); else { introduced = true; notice(`${text}，點頭像幫忙斬`); }
    }
    called = needs;
  };
  /** 每格看一次援護的情況。gap 是過了幾毫秒。 */
  const watchAid = (gap: number) => {
    if (quiet > 0 && (quiet -= gap) <= 0) hand.dirty = true;
    const { seat: target } = rescue;
    if (online) {
      if (target === null) return;
      const refused = core().options(target).aid;
      if (refused) { aimed = null; closeRescue(); notice(describeRefusal(refused)); } else if (rescue.work(thinking)) hand.dirty = true;
      return;
    }
    const battle = core(), why = battle.refusal({ kind: 'keep-aid' });
    if (target !== null) {
      const refused = battle.options(target).aid;
      // 這一波結束、首領倒下、別人先救了：關掉選牌，什麼都不出。
      if (refused || why !== 'aid-busy') { closeRescue(); notice(refused ? describeRefusal(refused) : '這次援護取消了'); }
      else if (rescue.work(thinking)) hand.dirty = true;
      return;
    }
    // 自動戰鬥沒有人操作，不停下來問。
    const driven = session.shown.manualSeats.length > 0;
    // 最後一招還在播，核心還不收「保留援護」，等待中的電腦卻已經可以自己斬掉。先請她停著，播完再問玩家。
    if (driven && !asked && (why === 'busy' || why === 'aid-busy')) {
      const { rows, manualSeats, busySeats } = battle.state();
      const last = busySeats.length > 0 && rows.every((row, id) => row.state === 'ready' || row.state === 'offer' && !manualSeats.includes(id));
      const waiting = last ? setup.seats.findIndex((_, id) => needy(id)) : -1;
      if (waiting >= 0) { if (why === 'busy') aimAt(waiting); return; }
      if (why === 'aid-busy' && aimed !== null) { aimAt(null); return watchAid(0); }
    }
    if (why !== null || !driven || !deciding()) {
      if (session.holding('ask')) { session.resume('ask'); hand.dirty = true; }
      askLeft = askTime; asked = false;
      return;
    }
    if (asked || session.holding('deck')) return;
    if (!session.holding('ask')) { session.hold('ask'); hand.dirty = true; say('要援護嗎？可以點求援的頭像，或保留援護'); }
    const before = Math.ceil(askLeft / 1000);
    askLeft -= gap;
    if (askLeft <= 0) { asked = true; session.resume('ask'); }
    if (Math.ceil(askLeft / 1000) !== before) hand.dirty = true;
  };

  let request = 0, unhook = () => {}, warm = false;
  /** 第一次有牌爆開時，瀏覽器要先準備裁切加淡出的畫法，會頓一格五六十毫秒。趁發牌先在看不見的地方做一次。 */
  const warmUp = () => {
    const card = hand.el.querySelector('.hc');
    if (!card) return;
    warm = true;
    const box = html(`<div class="warmup"><div class="hc burst">${card.innerHTML}</div></div>`);
    actors.el.append(box);
    // 牌爆開只有 0.3 秒，畫完馬上收，不留一張多的牌。
    setTimeout(() => box.remove(), 340);
  };
  const timing: number[] = [];
  // 轉成直拿、切到背景時，舞台會停：規則時間跟著停，進行中的手勢作廢。
  const watch = () => { request = requestAnimationFrame(watch); if (stage.paused) hand.abort(); };
  /** 舞台畫圖之前呼叫，所以牌、數字和場上的動作一定在同一格。 */
  const frame = (gap: number) => {
    const begun = performance.now();
    // 暫停中：倒數、演出和結算都停在原地。
    if (pause.paused) { actors.step(gap); if (hand.dirty) render(); return; }
    if (cast > 0 && (cast -= gap) <= 0) skipCast();
    if (online) online.match.tick(gap); else session.tick(gap);
    if (!actors.starring) watchAid(gap);
    idle += gap;
    if (book.turned()) { hand.picker.sync(); hand.dirty = true; }
    const { pick } = hand.picker, first = pick === null ? null : session.battle.state().rows[seat]!.hand.findIndex(card => card.id === pick);
    if (!session.holding('cast') && book.work(thinking, first) && first !== null) hand.dirty = true;
    if (wantHint) giveHint();
    if (!taught && session.shown.wave === 1 && el.dataset.state === 'pick') { taught = true; if (pick === null) notice('點一張牌，再點發亮的牌', status.textContent!); }
    web?.step(gap);
    if (hand.dirty || idle > 9000 && idle - gap <= 9000) render();
    if (!warm && !actors.bare) warmUp();
    actors.step(gap);
    // 首領登場演完，介面回來的同一格就發牌，不會先閃一下整排牌。
    if (cast === Infinity && !actors.bare) { cast = dealTime; hand.deal(); }
    // 特寫蓋住畫面時收起介面。跳過的那一下手指放開時，底下的按鈕剛回來，也不能算按到。
    if (actors.starring || actors.bare) deaf = Math.max(deaf, deafTime); else { for (const sound of later.splice(0)) audio.play(sound.name, sound); if (deaf > 0 && (deaf -= gap) <= 0) hand.dirty = true; }
    if (deaf > 0) explain.rest();
    const now = [actors.bare, actors.changing, actors.won].join();
    if (now !== before) { if (before.startsWith('true') && !actors.bare) coming = backTime; before = now; hand.dirty = true; }
    if (coming > 0) coming -= gap;
    conclude(gap);
    const lesson = !!coach?.guide.showing;
    yielding = session.acting.has(seat) ? comboTime : Math.max(0, yielding - gap); if (mooned > 0 && (mooned -= gap) <= 0) hand.dirty = true;
    if (whisper.showing) { if (lesson || actors.bare || actors.starring || !roomy()) whisper.hide(); else whisper.step(gap); if (!whisper.showing) hand.dirty = true; }
    else if (!lesson && roomy() && !actors.bare && !actors.starring && !sheet && !tempo.running && !yielding && !mooned && toast.hidden && ask.hidden && !explain.showing && el.dataset.state === 'pick' && !actors.words.shouting) { if (touch.look(session.shown, seat)) hand.dirty = true; else whisper.look(session.shown, seat); }
    // 牌多到排三排時戰況列會往上移，提醒跟著移，不蓋住它。
    if (whisper.showing) seatWhisper();
    if (!touch.el.hidden) touch.el.style.top = hand.layout.rail - 32 + 'px';
    tempo.step(gap, !actors.changing && !actors.bare && !actors.starring && !foe.showing && quiet <= 0);
    coach?.step(gap, actors.starring || actors.bare || session.holding('deck') || tempo.running || !!sheet);
    el.classList.toggle('bare', actors.bare); el.classList.toggle('opening', actors.opening && actors.bare); el.classList.toggle('back', coming > 0);
    el.classList.toggle('starring', actors.starring); el.classList.toggle('deaf', deaf > 0);
    timing.push(performance.now() - begun);
    if (timing.length > 600) timing.shift();
  };

  // Esc 先收掉眼前的東西，不直接離開戰鬥。方向鍵選牌，Enter 或空白鍵確認。
  const keydown = (event: KeyboardEvent) => {
    // 結算蓋上之後，按鍵都交給結算和外殼。
    if (el.closest('[inert]') || el.querySelector('.results')) return;
    keyboard = true;
    // 按著不放會連續送出，確認鍵只認第一下。
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) return event.preventDefault();
    if (actors.starring || actors.bare || deaf > 0) {
      // 切視窗、縮放網頁的組合鍵照常，不算跳過。
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (['Enter', ' ', 'Escape'].includes(event.key)) { deaf = tapTime; hurry(); }
      return;
    }
    if (event.key === 'Escape') {
      event.stopImmediatePropagation();
      if (foe.showing) foe.close(); else if (rescue.seat !== null) cancelRescue(); else if (hand.picker.pick !== null) hand.picker.clear();
      else if (!event.repeat) { explain.hide(); pause.open(true); }
      return;
    }
    if (foe.showing) { if (event.key === 'Tab') event.preventDefault(); return; }
    hurry();
    if (!tempo.running && (rescue.seat !== null ? rescue.key(event) : hand.key(event))) event.preventDefault();
  };
  /** 跳過正在演的。登場跳過就直接可以打，不等發牌，只擋住同一下手指按到剛回來的按鈕。 */
  const hurry = () => { const { opening, bare } = actors; if (summary && !bare) rushed = true; actors.hurry(); if (opening) deaf = startTime; skipCast(); };
  const press = () => { idle = 0; keyboard = false; if (deaf > 0) deaf = tapTime; hurry(); };
  const background = () => { if (document.hidden) hand.abort(); };

  return {
    el,
    enter() {
      addEventListener('keydown', keydown, { capture: true });
      el.addEventListener('pointerdown', press, { capture: true });
      el.addEventListener('pointermove', () => explain.wake());
      document.addEventListener('visibilitychange', background);
      addEventListener('blur', background);
      measure();
      if (!online) enteredWith(booked, ledger.trip);
      session.start();
      pause.sync();
      unhook = stage.onFrame(frame);
      request = requestAnimationFrame(watch);
      if (debugging()) Object.assign(window, { battle: { session, actors, book, hand, rescue, timing, match: online?.match, crew: online?.crew, get seat() { return seat; }, rehearse: (change: Parameters<typeof rehearse>[2]) => rehearse(setup, session.battle, change) } });
    },
    leave() { cancelAnimationFrame(request); unhook(); hand.abort(); },
    dispose() {
      cancelAnimationFrame(request); unhook();
      actors.dispose();
      pause.dispose(); tempo.dispose();
      sheet?.dispose();
      coach?.dispose();
      clearTimeout(toastTimer);
      explain.hide();
      sizes.disconnect();
      removeEventListener('keydown', keydown, { capture: true });
      document.removeEventListener('visibilitychange', background);
      removeEventListener('blur', background);
      hand.picker.clear();
    },
  };
}
