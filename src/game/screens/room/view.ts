// 連線共鬥：大廳（自己的名牌、公開房間）和房間（大家站在甲板上、聊天、配裝、準備）。
// 連線和狀態都在 online/club.ts，這裡只畫出來、把按的事交過去。玩家打的字一律用 textContent。
import { heroes, type Hero } from '../../../hunt/heroes';
import { passiveName } from '../../../hunt/passives';
import { type BossId, bosses } from '../../../hunt/roster';
import { swords, type Weapon } from '../../../hunt/rules';
import { type Reconnect, lobbyAvailable, type RoomEntry } from '../../../online/directory';
import { clampName, colorNames, displayNames } from '../../../online/identity';
import { limitInput } from '../../../online/typing';
import { audio } from '../../audio';
import { face, tint } from '../../battle/faces';
import { skillText } from '../../battle/skills';
import { openCampaign, unsavedText } from '../../campaign/store';
import { openClub } from '../../online/club';
import { costumeName, describe } from '../../online/kit';
import { skyForm, skyOf } from '../../port/places';
import { assets, assetUrl } from '../../shell/catalog';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import { skillOf } from '../forge/data';
import { passiveText, traitText } from '../formation/data';
import { affinity } from '../map/data';
import { bladeIcon, bust, core, eye, foe, medal, person, quiet, shirt, tag, text } from './pics';
import { type Stand, Standing } from './standing';
import '../formation/formation.css';
import './room.css';

const tabs = [['hero', person, '角色'], ['blade', icon('sword'), '劍'], ['passive', icon('charm'), '被動'], ['costume', shirt, '衣服'], ['tag', tag, '名牌']] as const;
type Tab = typeof tabs[number][0];
/** 打一場回來還看著同一頁。 */
const kept: { tab: Tab } = { tab: 'hero' };

export async function openRoom({ nav, stage, scope, layer, device }: ScreenContext): Promise<ScreenView> {
  const club = openClub(nav, stage), standing = scope.own(new Standing(stage, scope, layer));
  const el = html(`<div class="rm">
    <div class="rm-area" aria-hidden="true"></div>
    <div class="rm-lobby" hidden>
      <div class="rm-top"><button class="plate plate-icon rm-back" id="home" aria-label="回港口">${icon('back')}</button><h1 class="plate rm-title"><b>連線共鬥</b></h1></div>
      <section class="fm-card rm-me" aria-label="玩家身分"></section>
      <section class="fm-panel rm-hall" id="lobby" aria-label="大廳">
        <header><h2>公開大廳</h2><button class="plate" id="refresh"><span class="plate-row">${icon('auto')}重整大廳</span></button></header>
        <div class="rm-say"></div>
        <ul id="rooms" aria-label="房間列表" aria-busy="false"></ul>
        <p id="empty" hidden>現在沒有公開的房間。<br>自己開一間，邀朋友一起來吧！</p>
        <p class="rm-busy" role="status" hidden><span></span><button class="plate" id="cancel"><span class="plate-row">取消</span></button></p>
      </section>
      <button class="go fm-go" id="open" autofocus><b class="ol">建立房間</b></button>
    </div>
    <div class="rm-inside" id="inside" role="group" aria-label="房間" hidden>
      <div class="rm-top"><button class="plate plate-icon rm-back" id="leave" aria-label="退出房間">${icon('back')}</button><h1 class="plate rm-title"><b id="title"></b></h1></div>
      <section class="fm-panel rm-side">
        <div class="rm-info"><b id="count"></b><div id="passwordBox"><button id="password" aria-label="複製密碼"></button><button id="eye"></button></div></div>
        <div class="rm-chat"></div>
      </section>
      <div class="rm-goal"><button class="note" id="target"></button><p class="note" id="swap" role="status" hidden></p><div class="rm-say"></div><p class="ol" id="saveState" role="status" hidden></p></div>
      <ul id="members" aria-label="房間成員"></ul><div class="rm-empty" aria-hidden="true"></div>
      <section class="fm-panel" id="kit" aria-label="我的配裝"><div class="fm-tabs" role="group" aria-label="要換什麼">${tabs.map(([id, mark, name]) => `<button data-tab="${id}">${mark}<b>${name}</b></button>`).join('')}</div><div class="fm-page"></div></section>
      <button class="go fm-go" id="ready"><b class="ol"></b></button>
    </div>
    <p id="copied" role="status"></p>
    <p class="note rm-closed" role="alert" hidden>連線共鬥尚未開放。</p>
  </div>`);
  el.style.setProperty('--ores', `url('${assetUrl(assets.get('scenes/forge-ores')!, device.textures)}')`);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const lobby = part('.rm-lobby'), inside = part('.rm-inside'), list = part('#members'), blanks = part('.rm-empty'), page = part('.fm-page'), area = part('.rm-area'), hall = part('.rm-hall');
  const alert = html('<p id="alert" class="note" role="alert" hidden></p>');
  let read = '', tab: Tab = kept.tab, alive = true, revealed = false;
  /** 內容沒變就不重畫：房間每秒廣播好幾次，重畫會打斷按到一半的手指和鍵盤焦點。 */
  const drawn = new Map<string, string>(), changed = (what: string, now: unknown) => { const text = JSON.stringify(now); if (drawn.get(what) === text) return false; drawn.set(what, text); return true; };

  /* ── 名牌：大廳和房間共用同一份 ── */
  const badge = html(`<div class="rm-badge"><label><span>玩家 ID</span><input id="player" name="player" autocomplete="off" enterkeyhint="done"></label><div id="colors" role="group" aria-label="顏色"></div></div>`), player = badge.querySelector('input')!;
  player.value = club.mine.name;
  const composing = limitInput(player, clampName, name => club.rename(name));
  player.addEventListener('change', () => { if (!composing() && !clampName(player.value)) player.value = club.mine.name; });
  const swatches = colorNames.map((name, index) => {
    const button = html<HTMLButtonElement>(`<button class="swatch" aria-label="${name}"><i class="c${index}"></i></button>`);
    button.onclick = () => club.pickColor(index);
    return button;
  });
  badge.querySelector('#colors')!.append(...swatches);
  function drawBadge() {
    const { current } = club, others = new Set(current?.room.members.filter(({ id }) => id !== current.me).map(({ color }) => color)), chosen = club.member?.color ?? club.mine.color, shut = !!current && !club.idle;
    player.disabled = shut;
    if (document.activeElement !== player && !composing()) player.value = club.mine.name;
    swatches.forEach((button, index) => {
      const banned = others.has(index);
      button.disabled = banned || shut;
      button.classList.toggle('banned', banned);
      button.setAttribute('aria-pressed', String(index === chosen));
      button.title = colorNames[index] + (banned ? '（已有人選了）' : '');
    });
  }

  /* ── 大廳 ── */
  function row(entry: RoomEntry) {
    const item = text('li', 'rm-row'), join = text('button', 'plate rm-join', entry.status === 'replacement' ? '接手席位' : '加入'), open = entry.status === 'replacement';
    item.append(text('b', 'rm-name', entry.name));
    let typed: HTMLInputElement | null = null;
    if (open) item.append(text('span', 'rm-mark open', '開放席位'));
    else if (entry.locked) {
      const lock = html(`<span class="lock" role="img" aria-label="有密碼">${icon('lock')}</span>`);
      typed = Object.assign(document.createElement('input'), { type: 'password', autocomplete: 'off', placeholder: '密碼' });
      typed.setAttribute('aria-label', '房間密碼');
      typed.onkeydown = event => { if (event.key === 'Enter') join.click(); };
      item.append(lock);
    }
    item.append(text('span', 'rm-count', `${entry.occupied} / ${entry.capacity}`));
    if (typed) item.append(typed);
    join.type = 'button';
    join.onclick = () => club.join(entry, typed?.value.trim());
    item.append(join);
    return item;
  }
  // 這個瀏覽器曾在這間進行中的房間斷線或退出：憑證直接加入，不必密碼。
  function reconnectRow(entry: Reconnect) {
    const item = text('li', 'rm-row back'), back = text('button', 'plate rm-join', '重新連線');
    back.onclick = () => club.comeBack(entry.id);
    item.append(text('b', 'rm-name', entry.name), text('span', 'rm-mark', '等待重連'), back);
    return item;
  }
  function drawLobby() {
    const { rooms, reconnect, loading, loaded } = club.lobby;
    const list = part('#rooms');
    list.setAttribute('aria-busy', String(loading));
    if (changed('rooms', [rooms, reconnect])) {
      // 重整時留著打到一半的密碼。
      const typed = new Map([...list.querySelectorAll<HTMLElement>('.rm-row')].map(item => [item.dataset.id, item.querySelector('input')?.value ?? '']));
      list.replaceChildren(...reconnect.map(reconnectRow), ...rooms.map(entry => { const item = row(entry), input = item.querySelector('input'); item.dataset.id = entry.id; if (input) input.value = typed.get(entry.id) ?? ''; return item; }));
    }
    part('#empty').hidden = !loaded || rooms.length + reconnect.length > 0;
    const busy = part('.rm-busy');
    busy.hidden = !club.busy;
    busy.querySelector('span')!.textContent = club.busy === 'new' ? '正在建立房間…' : '正在連線…';
  }

  /* ── 房間 ── */
  function drawMembers() {
    const { room, me } = club.current!, labels = displayNames(room.members);
    if (!changed('members', [room.members.map(({ id, name, color, ready, loadout }) => [id, name, color, ready, loadout]), room.host, room.capacity, me])) return;
    list.replaceChildren(...room.members.map((member, i) => {
      const { hero, weapon, passive } = member.loadout, item = text('li', `rm-tag${member.id === me ? ' mine' : ''}${member.ready ? ' ready' : ''}`), top = text('span', 'rm-who'), gear = text('span', 'gear');
      top.append(text('i', 'dot c' + member.color), text('b', '', member.name));
      if (labels[i]!.suffix) top.append(text('small', 'twin', labels[i]!.suffix));
      gear.innerHTML = `<img src="${bladeIcon(weapon)}" alt="" draggable="false">${passive ? core(passive as BossId) : ''}`;
      gear.append(text('span', 'sr', describe(member.loadout)));
      gear.title = describe(member.loadout);
      item.style.setProperty('--tint', `var(--${tint(hero as Hero)})`);
      item.append(top);
      if (member.id === room.host) item.append(text('small', 'rm-host', '房主'));
      item.append(gear, text('span', 'state' + (member.ready ? ' on' : ''), member.ready ? '準備' : '未準備'));
      return item;
    }));
    blanks.replaceChildren(...Array.from({ length: room.capacity - room.members.length }, () => text('span', 'rm-blank ol', '等人加入')));
    arrange();
  }
  function drawGoal() {
    const { room } = club.current!, boss = room.target as BossId, foeOf = affinity(boss), { swap } = room, who = swap && displayNames(room.members).find(({ id }) => id === swap.who);
    const button = part<HTMLButtonElement>('#target');
    if (changed('goal', [boss, club.hosting])) {
      button.innerHTML = `<span class="rm-beast">${foe(boss)}</span><span class="rm-foe"><small>討伐</small><b id="targetText">${bosses[boss].short}</b></span><span class="rm-odds"><small>弱點</small>${medal(foeOf.weak.element)}<small>抗性</small>${medal(foeOf.resist.element)}</span>${club.hosting ? '<em>換首領</em>' : ''}`;
      button.classList.toggle('still', !club.hosting);
      button.setAttribute('aria-label', `${club.hosting ? '換首領，現在是' : '討伐'}${bosses[boss].name}，弱點${foeOf.weak.name}，抗性${foeOf.resist.name}`);
    }
    button.disabled = !club.hosting || !club.idle;
    const note = part('#swap');
    // 看過了（自己按下準備）或開始倒數就收掉，取消準備也不再跳出來。
    const news = JSON.stringify(swap);
    if (swap && (club.member?.ready || !club.idle)) read = news;
    note.hidden = !who || read === news;
    if (who) note.textContent = `${who.name}${who.suffix}還沒解鎖${bosses[swap!.from as BossId].short}，換成大家都能打的${bosses[swap!.to as BossId].short}了。${room.members.length > 1 ? '請再準備一次。' : ''}`;
  }
  const cell = (key: string, inner: string, on: boolean, name: string) => `<button class="fm-cell" data-pick="${key}" aria-pressed="${on}" aria-label="${name}">${inner}</button>`;
  const told = (name: string, extra: string, line: string) => `<div class="fm-told"><p><b>${name}${extra ? `<em>${extra}</em>` : ''}</b><span>${line}</span></p></div>`;
  function pages(): string {
    const { kit, pick } = club, hero = pick.hero as Hero;
    if (tab === 'hero') return `<div class="rm-heroes" role="group" aria-label="角色">${kit.heroes.map(id => `<button class="rm-hero" data-pick="${id}" aria-pressed="${id === hero}" style="--tint:var(--${tint(id)})">${face(id)}<b>${heroes[id].name}</b></button>`).join('')}</div>${told(heroes[hero].name, heroes[hero].active, `${skillText[hero]}。${traitText[hero]}。`)}`;
    if (tab === 'blade') {
      const id = pick.weapon as Weapon, skill = skillOf(id);
      return `<div class="fm-grid" role="group" aria-label="劍">${kit.blades.map(one => cell(one, `<img src="${bladeIcon(one)}" alt="" draggable="false">`, one === id, swords[one].name)).join('')}</div>${told(swords[id].name, skill.art, skill.line)}`;
    }
    if (tab === 'passive') {
      const id = pick.passive as BossId | null;
      return `<div class="fm-grid" role="group" aria-label="被動">${cell('none', '<i class="fm-none"></i>', !id, '不帶被動')}${kit.passives.map(one => cell(one, core(one), one === id, passiveName(one))).join('')}</div>${told(id ? passiveName(id) : '不帶被動', '', id ? passiveText[id] + '。' : kit.passives.length ? '挑一個帶上吧。' : '打贏同一隻首領 3 次，就能學會牠的被動。')}`;
    }
    if (tab === 'costume') {
      const list = kit.costumes(hero), now = pick.costume ?? list[0];
      return `<div class="fm-closet" role="group" aria-label="衣服">${list.map(id => { const name = costumeName(hero, id), look = bust(hero, id);
        return `<button class="fm-dress" data-pick="${id}" aria-pressed="${id === now}" aria-label="${name}">${look ? `<i style="${look}"></i>` : `<i class="fm-moon">${icon('moon')}</i>`}<b>${name}</b></button>`; }).join('')}${list.length < 2 ? `<p class="fm-only">${heroes[hero].name}現在<br>只有這一套。</p>` : ''}</div>`;
    }
    return '<div class="rm-mine"></div>';
  }
  function drawKit() {
    const locked = !club.idle || !!club.member?.ready;
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-tab]')) button.setAttribute('aria-pressed', String(button.dataset.tab === tab));
    if (changed('kit', [tab, club.pick, club.kit.heroes, club.kit.blades, club.kit.passives, club.kit.costumes(club.pick.hero as Hero)])) {
      const held = page.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.pick : undefined;
      page.innerHTML = pages();
      if (tab === 'tag') page.querySelector('.rm-mine')!.append(badge);
      for (const button of page.querySelectorAll<HTMLButtonElement>('[data-pick]')) button.onclick = () => choose(button.dataset.pick!);
      if (held) page.querySelector<HTMLElement>(`[data-pick="${held}"]`)?.focus({ preventScroll: true });
    }
    for (const button of page.querySelectorAll<HTMLButtonElement>('[data-pick]')) button.disabled = locked;
    part('#kit').classList.toggle('locked', locked && tab !== 'tag');
  }
  function choose(id: string) {
    const { pick } = club;
    if (tab === 'hero' && id !== pick.hero) club.wear({ hero: id });
    else if (tab === 'blade' && id !== pick.weapon) club.wear({ weapon: id });
    else if (tab === 'passive' && (id === 'none' ? null : id) !== pick.passive) club.wear({ passive: id === 'none' ? null : id });
    else if (tab === 'costume' && id !== pick.costume) club.wear({ costume: id });
    else return;
    audio.play(tab === 'blade' ? 'ward' : 'skill');
  }
  function drawRoom() {
    const { room } = club.current!, ready = part<HTMLButtonElement>('#ready'), prepared = !!club.member?.ready;
    part('#title').textContent = room.name;
    part('#count').innerHTML = `${room.members.length} / ${room.capacity}<i> 人</i>`;
    part('#passwordBox').hidden = room.password === '';
    part('#password').textContent = revealed ? room.password : '＊＊＊＊';
    if (changed('eye', revealed)) {
      const button = part('#eye');
      button.innerHTML = eye(!revealed);
      button.setAttribute('aria-pressed', String(revealed));
      button.setAttribute('aria-label', revealed ? '隱藏密碼' : '顯示密碼');
    }
    part('#copied').textContent = club.copied;
    const saved = part('#saveState');
    saved.hidden = club.stored === null;
    saved.textContent = club.stored ? '本機共用存檔' : unsavedText;
    saved.classList.toggle('error', club.stored === false);
    ready.querySelector('b')!.textContent = prepared ? '取消準備' : '準備開始';
    ready.classList.toggle('dim', prepared);
    ready.disabled = room.phase === 'started';
    drawGoal(); drawMembers(); drawKit();
  }

  /* ── 版面 ── */
  function arrange() {
    const wide = el.clientWidth, high = el.clientHeight;
    if (!alive || !wide || !high || lobby.hidden && inside.hidden) return;
    const { current } = club, seats = current ? current.room.capacity : 1, step = area.offsetWidth / seats, at = (seat: number) => (area.offsetLeft + (seat + .5) * step) / wide;
    const tags = current ? list : part('.rm-me'), foot = tags.offsetTop - 6;
    const stands: Stand[] = current ? current.room.members.map((member, seat) => ({ key: member.id, at: at(seat), loadout: member.loadout, ready: member.ready })) : [{ key: 0, at: at(0), loadout: club.pick, ready: false }];
    standing.place(stands, Array.from({ length: seats - stands.length }, (_, i) => at(stands.length + i)), { foot: foot / high, step: step / high, room: (foot - (current ? 96 : 60)) / high });
    [...list.children].forEach((item, seat) => { (item as HTMLElement).style.cssText += `;left:${(at(seat) * wide - list.offsetLeft).toFixed(1)}px;width:${(step - 4).toFixed(1)}px`; });
    [...blanks.children].forEach((item, i) => { (item as HTMLElement).style.cssText = `left:${(at(stands.length + i) * wide - blanks.offsetLeft).toFixed(1)}px;width:${(step - 4).toFixed(1)}px`; });
  }

  function draw() {
    if (!alive) return;
    const here = club.current, moved = changed('mode', !!here);
    lobby.hidden = !!here || !lobbyAvailable; inside.hidden = !here; part('.rm-closed').hidden = lobbyAvailable;
    el.dataset.mode = here ? 'room' : 'lobby';
    if (moved) {
      revealed = false;
      (here ? inside : hall).querySelector('.rm-say')!.append(alert);
      drawn.delete('members'); drawn.delete('kit');
      if (!here) { part('.rm-me').append(badge); drawn.delete('rooms'); }
    }
    // 聊天室由戰場還回來之後接走。
    if (here && !club.hud.fighting && !inside.contains(club.hud.chat)) { const log = club.hud.chat.querySelector('#chatLog')!; part('.rm-chat').append(club.hud.chat); log.scrollTop = log.scrollHeight; }
    if (alert.textContent !== club.alert) alert.textContent = club.alert;
    alert.hidden = !club.alert;
    drawBadge();
    if (here) drawRoom(); else drawLobby();
    if (moved || !here) arrange();
  }

  part('#home').onclick = () => club.goHome();
  part('#refresh').onclick = () => { club.hush(); void club.refresh(); };
  part('#cancel').onclick = () => club.cancel();
  part('#open').onclick = () => { club.hush(); nav.open('room-create'); };
  part('#leave').onclick = () => { if (club.hosting && club.current!.room.members.length > 1) nav.open('room-quit'); else club.leaveRoom(); };
  part('#target').onclick = () => nav.open('room-foe');
  part('#password').onclick = () => club.copyPassword();
  part('#eye').onclick = () => { revealed = !revealed; draw(); };
  part('#ready').onclick = () => club.ready();
  alert.onclick = () => club.hush();
  for (const button of el.querySelectorAll<HTMLButtonElement>('[data-tab]')) button.onclick = () => { tab = kept.tab = button.dataset.tab as Tab; drawKit(); };
  quiet(el);

  const off = club.on(draw), resized = new ResizeObserver(arrange);
  resized.observe(el); resized.observe(area);
  stage.phase(skyForm(skyOf(openCampaign().save)), 0);
  club.arrive();
  draw();

  return {
    el,
    enter() { audio.music('port'); arrange(); },
    dispose() {
      alive = false;
      off(); resized.disconnect();
      // 戰場可能已經把聊天室接走了，還在這裡才放手。
      if (el.contains(club.hud.chat)) club.hud.chat.remove();
    },
  };
}
