import { Vector3 } from 'three';
import { heroes } from '../../hunt/heroes';
import { type BossId, bosses } from '../../hunt/roster';
import { settings } from '../shell/settings';
import { chapterOf } from '../campaign/road';
import { openCampaign } from '../campaign/store';
import { loadPuppet, outfitsOf, puppets, swordIds } from '../puppet/load';
import type { Puppet } from '../puppet/puppet';
import { assets, assetUrl } from '../shell/catalog';
import type { Navigator } from '../shell/navigator';
import type { ScreenContext, ScreenView } from '../shell/types';
import { buildings, spotOn, tallOf } from '../stage/sets/harbor/layout';
import { pointed } from '../stage/sets/harbor/live';
import type { Standee } from '../stage/standee';
import { openHunt } from '../story/before';
import { html, icon } from '../ui/dom';
import { chapterCard, expedition, quarry } from './depart';
import { interruptedPrompt } from './interrupted';
import { crowd, outfitFor, type Person, sayings } from './people';
import { bringWolf, type Wolf } from './wolf';
import { digest, newsOf, noticed, type Place, type PlaceId, placeOf, places, skyForm, skyOf } from './places';
import { trip } from './trip';
import './port.css';

/** 主將和夥伴多高，公尺。 */
const tall = 2.4;
/** 名牌立在建築的哪裡：左右 0～1、離地幾公尺。 */
const signAt: Readonly<Record<PlaceId, readonly [number, number]>> = { guild: [.42, .15], forge: [.42, .1], codex: [.68, .1], dock: [.72, 2.1] };
/** 每個人說到第幾句。離開再回來接著說，不會每次都從第一句開始。 */
const told = new Map<string, number>();
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * idle 可以操作；going 正走進建築；inside 停在還沒開放的建築前；
 * out 已經打開別的畫面；coming 正走回港口中間。
 */
type Mode = 'idle' | 'going' | 'inside' | 'out' | 'coming';
interface Standing { person: Person; readonly button: HTMLButtonElement; body?: { puppet: Puppet; standee: Standee }; seen: number }

/** 最近一次是用鍵盤操作。從別的畫面走回來時，才知道要不要把焦點放回按鈕上。 */
let keyed = false;
addEventListener('keydown', () => { keyed = true; }, { capture: true });
addEventListener('pointerdown', () => { keyed = false; }, { capture: true });

let watched: Navigator | null = null;
/** 一路退到標題（港口不在下面了），就不必再從建築拉回來。 */
function watch(nav: Navigator) {
  if (watched === nav) return;
  watched = nav;
  nav.onChange(() => { if (!nav.path.includes('port')) trip.away = null; });
}

const fresh = '<i class="port-new" aria-hidden="true">!</i>';
const foeAsset = (boss: BossId) => assets.get('scenes/harbor-foe-' + boss);

export function openPort({ nav, stage, scope }: ScreenContext): ScreenView {
  watch(nav);
  const campaign = openCampaign(), { save } = campaign, boss = quarry(save), chapter = chapterCard(save);
  const talk = { boss, cleared: chapterOf(save).cleared }, foe = foeAsset(boss);
  const el = html(`<div class="port" data-mode="coming">
    <div class="port-land"></div>
    <div class="port-folk"></div>
    <div class="port-signs">${places.map(({ id, name }) => `<button class="port-sign c-${id}" data-place="${id}"><span class="port-board"><span class="port-crest">${icon(id)}</span>${name}</span></button>`).join('')}</div>
    <div class="port-top">
      <h1 class="port-chapter plate">${icon('map')}<b>${chapter.title}　${bosses[boss].place}</b>
        <span class="port-trail" role="img" aria-label="本章 ${chapter.stops.length} 個目標，已完成 ${chapter.stops.filter(({ done }) => done).length} 個">${chapter.stops.map(({ done, now }) => `<i class="${now ? 'now' : done ? 'done' : ''}"></i>`).join('<u></u>')}</span></h1>
      <div class="port-tools">
        <button class="plate plate-icon" data-act="back" aria-label="回標題">${icon('back')}</button>
        <button class="plate plate-icon" data-act="settings" aria-label="設定">${icon('gear')}</button>
      </div>
    </div>
    <nav class="port-nav" aria-label="港口設施">${places.map(({ id, name }) => `<button class="c-${id}" data-place="${id}">${icon(id)}<b class="ol">${name}</b></button>`).join('')}</nav>
    <button class="plate port-team" aria-label="編成">${icon('swords')}<b>編成</b></button>
    <button class="go port-depart" autofocus aria-label="出發討伐，${bosses[boss].name}">
      <span class="port-foe">${foe ? `<img src="${assetUrl(foe, 'full')}" alt="" draggable="false">` : ''}</span>
      <b class="ol">出發討伐</b><span class="ol">${bosses[boss].name}</span>
    </button>
    <p class="note port-say" role="status" hidden></p>
    <section class="port-card" aria-live="polite"></section>
  </div>`);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const land = part('.port-land'), folk = part('.port-folk'), bubble = part('.port-say'), card = part('.port-card'), hud = [folk, part('.port-signs'), part('.port-top'), part('.port-nav'), part('.port-team'), part('.port-depart')];
  const signs = places.map(({ id }) => ({ id, button: part<HTMLButtonElement>(`.port-sign.c-${id}`), wide: 0, x: 0 }));

  let mode: Mode = 'coming', alive = true, turn = 0, walk = Promise.resolve(), here: PlaceId | null = null;
  const set = (to: Mode) => {
    mode = el.dataset.mode = to;
    // 看不到的東西也不能用鍵盤選到。
    for (const item of hud) item.inert = to !== 'idle';
    card.inert = to !== 'inside';
    if (to !== 'idle') hush();
    if (to === 'idle') queueMicrotask(askAgain);
    pointed.at = to === 'going' || to === 'inside' ? here : null;
  };

  // ── 上次中斷的討伐 ──
  const interrupted = interruptedPrompt({
    root: el,
    picture: boss => { const image = foeAsset(boss); return image ? assetUrl(image, 'full') : null; },
    depart: () => void visit(placeOf('dock')!, () => nav.open('battle')),
    block: on => { for (const item of hud) item.inert = on; if (on) { hush(); pointed.at = null; } },
  });
  const askAgain = () => { if (alive && mode === 'idle' && nav.path.at(-1) === 'port') interrupted.ask(); };

  // ── 新東西的記號 ──
  const nameOf = (hero: keyof typeof heroes) => heroes[hero].name;
  function badges() {
    const news = newsOf(campaign.save, nameOf);
    for (const { id, name } of places) {
      const mine = news.filter(({ place }) => place === id);
      for (const button of el.querySelectorAll<HTMLElement>(`[data-place=${id}]`)) {
        button.querySelector('.port-new')?.remove();
        if (mine.length) (button.querySelector('.port-board') ?? button).append(html(fresh));
        button.setAttribute('aria-label', mine.length ? `${name}，有新東西：${digest(mine).join('、')}` : name);
      }
    }
    // 舊編成有調整時記號放在「編成」上，進去看過說明才會消失。
    const team = part('.port-team'), changed = campaign.save.notices.length > 0;
    team.querySelector('.port-new')?.remove();
    if (changed) team.append(html(fresh));
    team.setAttribute('aria-label', changed ? '編成，隊伍有調整' : '編成');
    return news;
  }

  // ── 走進建築 ──
  // 走進建築時在瀏覽紀錄多塞一筆，系統返回鍵和 Esc 就會先回到港口，不會直接退到標題。
  const marked = () => (history.state as { port?: string } | null)?.port !== undefined;
  const mark = (id: PlaceId) => history.pushState({ ...history.state as object, port: id }, '');
  const unmark = () => new Promise<void>(done => {
    if (!marked()) return done();
    addEventListener('popstate', () => done(), { once: true });
    history.back();
  });

  function show(place: Place, news: readonly string[]) {
    card.className = `port-card c-${place.id}`;
    card.replaceChildren(html(`<div><h2>${icon(place.id)}${place.name}<em>之後開放</em></h2><p>${place.about}</p>
      ${news.length ? `<ul>${news.map(text => `<li>${text}</li>`).join('')}</ul>` : ''}</div>`), html(`<button class="go port-return"><b class="ol">回港口</b></button>`));
    card.querySelector('button')!.onclick = () => nav.back();
  }

  /** 走到建築前面。`go` 沒寫就打開這棟建築自己的畫面，還沒做好的留在門口說明。 */
  async function visit(place: Place, go?: () => void) {
    if (mode !== 'idle') return;
    // 用鍵盤操作的人，走到門口後焦點跟過去；滑鼠和手指不需要，免得冒出外框。
    const byKey = el.querySelector(':focus-visible') !== null, mine = ++turn, target = place.screens.find(id => nav.has(id)), open = go ?? (target && (() => nav.open(target)));
    here = place.id;
    set('going');
    mark(place.id);
    if (!go) {
      const news = newsOf(campaign.save, nameOf).filter(item => item.place === place.id);
      if (news.length) campaign.update(now => ({ save: noticed(now, news) }));
      show(place, digest(news));
    }
    await (walk = stage.travel(place.id));
    if (mine !== turn) return;
    if (!open) { set('inside'); if (byKey) card.querySelector('button')!.focus({ preventScroll: true }); return; }
    set('out');
    trip.away = place.id;
    await unmark();
    if (mine === turn) open();
  }

  /** 走回港口中間。 */
  async function comeHome() {
    if (mode === 'idle' || mode === 'coming') return;
    const mine = ++turn, rushed = mode === 'going';
    trip.away = null;
    set('coming');
    // 還在往前推就先快轉走完，鏡頭才不會跳。
    if (rushed) { stage.hurry(); await walk; if (mine !== turn) return; }
    await (walk = stage.travel('port'));
    if (mine !== turn) return;
    refresh();
    set('idle');
    // 說明牌收起來後焦點會掉到頁面上，鍵盤就按不到東西。放回剛才那棟的按鈕；從別的畫面回來時放在「出發討伐」。
    const { activeElement: held } = document;
    if (keyed && (!held || held === document.body || held.closest('[inert]'))) (here ? part(`.port-nav [data-place=${here}]`) : part('.port-depart')).focus({ preventScroll: true });
  }
  /** 剛才打開的畫面可能改過存檔：接上最新內容，換了劍或造型的人重新上場。 */
  function refresh() {
    campaign.update(save => ({ save }));
    badges();
    const now = crowd(campaign.save, hero => known.includes(hero));
    for (const who of people) {
      const next = now.find(({ hero }) => hero === who.person.hero);
      if (!next || next.sword === who.person.sword && next.costume === who.person.costume) continue;
      who.person = { ...next, spot: who.person.spot };
      void arrive(who).catch(cause => { if (alive) console.warn('港口的人沒載到', next.hero, cause); });
    }
  }

  const popped = () => {
    // 瀏覽器的「下一頁」會回到走進建築時多塞的那筆。人還在港口中間，直接退回來，不然下一次返回會沒反應。
    if ((mode === 'idle' || mode === 'coming') && marked()) return history.back();
    if ((mode === 'going' || mode === 'inside') && !marked() && nav.path.at(-1) === 'port') void comeHome();
  };
  addEventListener('popstate', popped);
  // 從建築打開的面板關掉後，港口還在下面，自己走回來。
  const unwatch = nav.onChange(() => {
    // 設定、公告這類面板疊上來時讓開，收掉之後再問。
    if (nav.path.at(-1) !== 'port') interrupted.close(); else if (mode === 'out') void comeHome(); else queueMicrotask(askAgain);
  });
  const hurry = () => { if (mode === 'going' || mode === 'coming') stage.hurry(); };
  addEventListener('pointerdown', hurry);

  for (const button of el.querySelectorAll<HTMLElement>('[data-place]')) {
    const place = placeOf(button.dataset.place!)!;
    button.onclick = () => void visit(place);
    button.onpointerenter = button.onfocus = () => { if (mode === 'idle') pointed.at = place.id; };
    button.onpointerleave = button.onblur = () => { if (mode === 'idle' && pointed.at === place.id) pointed.at = null; };
  }
  part('[data-act=back]').onclick = () => nav.back();
  part('[data-act=settings]').onclick = () => nav.open('settings');
  part('.port-team').onclick = () => void visit(placeOf('guild')!, () => nav.open('formation'));
  part('.port-depart').onclick = () => void visit(placeOf('dock')!, () => {
    // 港口上面疊過設定或公告卡（帶新夥伴出戰）的話，手上的存檔是舊的，出發前先接上最新的。
    campaign.update(save => ({ save }));
    void openHunt(nav, { setup: { ...expedition(campaign.save, Math.floor(Math.random() * 2 ** 31)), autoFollow: settings.autoFollow } }, campaign);
  });
  if (!foe) void import('../battle/facts').then(({ beast }) => { if (alive) part('.port-foe').innerHTML = beast(boss, 0); }, cause => console.warn('首領小圖沒載到', cause));

  // ── 位置：3D 裡的一點在介面上的哪裡 ──
  const spot = new Vector3();
  let wide = 0, high = 0, floor = 0;
  const onScreen = (x: number, y: number, z: number): readonly [number, number] => { spot.set(x, y, z).project(stage.camera); return [(spot.x * .5 + .5) * wide, (.5 - spot.y * .5) * high]; };
  const measure = () => {
    wide = el.clientWidth; high = el.clientHeight; floor = part('.port-nav').offsetTop;
    for (const sign of signs) sign.wide = sign.button.offsetWidth;
  };
  const resized = new ResizeObserver(measure);
  resized.observe(el);

  function placeSigns() {
    const spots = signs.map(({ id }) => { const [across, up] = signAt[id], [x, , z] = spotOn(buildings[id], across, 0); return onScreen(x, up, z); });
    // 名牌留在畫面內，太近就往旁邊讓開。
    const gap = 4, edge = 10;
    signs.forEach((sign, i) => { const least = i ? signs[i - 1]!.x + (signs[i - 1]!.wide + sign.wide) / 2 + gap : edge + sign.wide / 2; sign.x = Math.max(spots[i]![0], least); });
    let most = wide - edge;
    for (let i = signs.length - 1; i >= 0; i--) { const sign = signs[i]!; sign.x = Math.min(sign.x, most - sign.wide / 2); most = sign.x - sign.wide / 2 - gap; }
    signs.forEach((sign, i) => { sign.button.style.transform = `translate(${(sign.x - sign.wide / 2).toFixed(1)}px, ${clamp(spots[i]![1], 74, floor - 66).toFixed(1)}px)`; });
  }

  // ── 站在港口的人 ──
  const known = puppets(), blades = swordIds();
  const people: Standing[] = crowd(save, hero => known.includes(hero)).map(person => {
    const button = html<HTMLButtonElement>(`<button class="port-person" data-who="${person.hero}" aria-label="${heroes[person.hero].name}" hidden></button>`);
    folk.append(button);
    return { person, button, seen: 0 };
  });
  let speaker: Standing | null = null, quiet = 0;
  function hush() { speaker = null; bubble.hidden = true; clearTimeout(quiet); }
  function speak(who: Standing, greet: boolean) {
    const { hero } = who.person, lines = sayings(hero, talk), n = told.get(hero) ?? 0;
    told.set(hero, n + 1);
    if (greet) who.body?.puppet.play('greet');
    hush();
    speaker = who;
    bubble.textContent = lines[n % lines.length]!;
    bubble.hidden = false;
    // 重新觸發彈出的動畫
    bubble.style.animation = 'none'; void bubble.offsetWidth; bubble.style.animation = '';
    placePeople();
    quiet = window.setTimeout(hush, 2800);
  }
  async function arrive(who: Standing) {
    const { person } = who, { hero, costume, sword, spot: { x, z, face } } = person;
    const puppet = await loadPuppet(scope, hero, { outfit: outfitFor(costume, outfitsOf(hero)), sword: blades.includes(sword) ? sword : 'basic' });
    // 載入途中又換了一把，就讓後來的那一次上場。
    if (!alive || who.person !== person) return;
    if (who.body) stage.dismiss(who.body.standee);
    const standee = stage.stand(puppet.standing(tall)).place(x, z).face(face).fade(0);
    who.body = { puppet, standee };
    who.button.hidden = false;
    who.button.onclick = () => speak(who, true);
  }
  // 一個人沒載到不影響其他人，也不擋港口。
  void Promise.all(people.map(who => arrive(who).catch(cause => { if (alive) console.warn('港口的人沒載到', who.person.hero, cause); }))).then(() => { if (alive) el.dataset.crew = 'ready'; });
  // 結局後狼趴在夜月旁邊，跟著夜月出現和淡出。
  const keeper = talk.cleared ? people.find(({ person }) => person.hero === 'yozuki') : undefined;
  let wolf: Wolf | null = null;
  if (keeper) void bringWolf({ stage, scope }, keeper.person.spot, () => alive).then(one => { wolf = one; }, cause => { if (alive) console.warn('狼沒載到', cause); });

  function placePeople() {
    for (const { person: { spot: { x, z } }, button, body } of people) {
      if (!body) continue;
      const [cx, feet] = onScreen(x, 0, z), head = onScreen(x, tall * 1.03, z)[1], h = feet - head, w = Math.max(46, h * .42);
      button.style.cssText = `width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;transform:translate(${(cx - w / 2).toFixed(1)}px, ${head.toFixed(1)}px)`;
    }
    if (!speaker) return;
    // 主將的泡泡在臉旁邊；後面的夥伴比較小，放在頭的右上方才不會擋到別人。
    const lead = speaker === people[0], { x, z } = speaker.person.spot, [cx, head] = onScreen(x, tall * .97, z), side = onScreen(x + tall * (lead ? .3 : .12), 0, z)[0] - cx, w = bubble.offsetWidth;
    // 用 translate 而不是 transform，彈出時的縮放才不會連位置一起縮。
    bubble.style.translate = `${clamp(cx + side, 8, wide - w - 8).toFixed(1)}px ${clamp(head - (lead ? 6 : 38), 64, high).toFixed(1)}px`;
  }

  let request = 0, last = performance.now(), leaving = false;
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    const ms = Math.min(100, now - last);
    last = now;
    if (stage.paused) return;
    // 走進建築時人淡出，鏡頭才不會穿過去；走回來時等鏡頭退到人前面再出現。
    // 從標題走過來時，要等標題的大立繪離開畫面，才不會同時看到兩個千鳥。
    const away = leaving || mode === 'going' || mode === 'inside' || mode === 'out', eye = stage.camera.position.z;
    for (const who of people) {
      if (!who.body) continue;
      const { puppet, standee } = who.body, wanted = away || mode === 'coming' && (eye > 12.2 || eye - who.person.spot.z < 6) ? 0 : 1;
      who.seen = stage.calm ? wanted : clamp(who.seen + Math.sign(wanted - who.seen) * ms / 320, 0, 1);
      standee.fade(who.seen);
      standee.root.visible = who.seen > 0;
      if (!who.seen) continue;
      puppet.follow(stage);
      puppet.advance(ms);
      standee.place(who.person.spot.x + puppet.travel, who.person.spot.z);
    }
    if (keeper) wolf?.show(keeper.seen, ms);
    if (mode === 'idle' || mode === 'coming') { if (!wide) measure(); placeSigns(); placePeople(); }
  };
  request = requestAnimationFrame(frame);

  // ── 直接點建築本身 ──
  const byDepth = [...places].sort((a, b) => buildings[b.id].z - buildings[a.id].z);
  const under = (event: PointerEvent | MouseEvent): Place | undefined => {
    const box = land.getBoundingClientRect(), x = (event.clientX - box.left) / box.width * wide, y = (event.clientY - box.top) / box.height * high;
    return byDepth.find(({ id }) => {
      const home = buildings[id], low = home.y ?? 0, [left, foot] = onScreen(home.x - home.wide * .47, low, home.z), [right, roof] = onScreen(home.x + home.wide * .47, low + tallOf(home) * .9, home.z);
      return x > left && x < right && y > roof && y < foot;
    });
  };
  const point = (event: PointerEvent) => { if (mode !== 'idle') return; pointed.at = under(event)?.id ?? null; land.style.cursor = pointed.at ? 'pointer' : ''; };
  land.onpointermove = land.onpointerdown = point;
  land.onpointerleave = () => { if (mode === 'idle') pointed.at = null; };
  land.onclick = event => { const place = under(event); if (place) void visit(place); };

  badges();
  // 從同一個場景走過來時慢慢變天，剛載入時直接就是那個天色。
  stage.phase(skyForm(skyOf(save)), document.querySelector('.screen.scene') ? 2.6 : 0);

  let hello = 0;
  return {
    el,
    enter() {
      leaving = false;
      if (marked()) history.back();
      measure();
      if (trip.away) { mode = 'out'; void comeHome(); }
      else if (mode !== 'idle' && mode !== 'inside') { turn++; set('idle'); hello = window.setTimeout(() => { if (mode === 'idle' && people[0]?.body && !speaker) speak(people[0], false); }, 700); }
    },
    leave() {
      leaving = true;
      hush();
      clearTimeout(hello);
      pointed.at = null;
      // 標題的構圖和立繪是照晴天畫的。
      if (nav.path.at(-1) === 'title') stage.phase(0, 1.8);
    },
    dispose() {
      alive = false; turn++;
      interrupted.close();
      cancelAnimationFrame(request);
      clearTimeout(hello); clearTimeout(quiet);
      removeEventListener('popstate', popped); removeEventListener('pointerdown', hurry);
      unwatch(); resized.disconnect();
      pointed.at = null;
      for (const { body } of people) if (body) stage.dismiss(body.standee);
      wolf?.leave();
    },
  };
}
