import { heroes } from '../../../hunt/heroes';
import { bosses } from '../../../hunt/roster';
import { audio } from '../../audio';
import { partnerOrder, roadOrder } from '../../campaign/road';
import { openCampaign } from '../../campaign/store';
import type { Box, PortraitLayout, Spot } from '../../portrait/types';
import { assets, assetUrl } from '../../shell/catalog';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import departure from '../../../assets/story/departure/layout.json';
import album from '../../../assets/story/album/layout.json';
import { chapters, type Credit } from './data';
import packages from './packages.json';
import { type Photo, photos } from './photos';
import { takeNext } from './request';
import { endingSeen, roleFor } from './spoilers';
import './credits.css';

/** 每秒往上捲幾像素（844×390 的尺）。整份大約一分半。 */
const speed = 46;
/** 一開始先停一下，讓人看到標題；玩家自己捲過之後，隔多久再接著捲。 */
const openingMs = 1500, restMs = 1800;

const link = (url: string | undefined, label: string, text: string) => url ? `<a href="${url}" target="_blank" rel="noreferrer" aria-label="${label}：${text}">${text}</a>` : `<span>${text}</span>`;
/** 一項：作品名大字，作者和授權小字。兩行都點得到出處。 */
function entry({ role, name, url, by, license, licenseUrl, note }: Credit): string {
  const small = [by && `<span>${by}</span>`, license && link(licenseUrl, '授權條款', license), note && `<span>${note}</span>`].filter(Boolean).join('');
  return `<dd>${role ? `<small>${role}</small>` : ''}<b>${link(url, '作品頁', name)}</b>${small ? `<p>${small}</p>` : ''}</dd>`;
}
const people = (title: string, list: readonly (readonly [string, string])[]) =>
  `<section class="film-cast"><h2>${title}</h2><ul>${list.map(([role, name]) => `<li><span>${role}</span><b>${name}</b></li>`).join('')}</ul></section>`;

const layouts = import.meta.glob<PortraitLayout>('../../../assets/portraits/*/layout.json', { eager: true, import: 'default' });
/** 背景已經畫著主角的相片：巨蟹趴在外海替小鎮擋浪那張，就是牠平靜的樣子。 */
const whole: ReadonlySet<string> = new Set(['crab']);
const small = (id: string) => { const art = assets.get(id); return art ? assetUrl(art, 'small') : ''; };
/** 站在背景前面的圖：首領是戰後劇情那張平靜的樣子。 */
const source = ({ id, hero, boss }: Photo) => whole.has(id) ? '' : small(hero ? 'portraits/' + hero : `bosses/${boss}-calm`);
/** 背景：首領在自己的戰場，夥伴在放晴的港口。全部在同一張拼圖裡，每張相片露出自己那一格。 */
function backdrop(id: string): string {
  const at = Math.max(0, album.cells.indexOf(id)), x = at % album.across * 560, y = Math.floor(at / album.across) * 350;
  return `<svg viewBox="0 0 560 350" preserveAspectRatio="xMidYMax slice"><svg width="560" height="350" viewBox="${x} ${y} 560 350"><image href="${assetUrl(assets.get('story/album')!, 'full')}" width="${album.across * 560}" height="${album.down * 350}" preserveAspectRatio="none"/></svg></svg>`;
}
/** 相片裡的主角。人物從大立繪的拼圖剪上半身，換上開心的表情，不另外出圖。 */
function picture(photo: Photo): string {
  const href = source(photo);
  if (!href) return '';
  const layout = photo.hero && layouts[`../../../assets/portraits/${photo.hero}/layout.json`];
  if (!layout) return `<img src="${href}" alt="" draggable="false">`;
  const { body, face, sheet: [wide, tall] } = layout, [x, y, w, h] = face.box;
  const cut = ([left, top, width, height]: Box, [at, down]: Spot) => `<svg x="${left}" y="${top}" width="${width}" height="${height}" viewBox="${at} ${down} ${width} ${height}"><image href="${href}" width="${wide}" height="${tall}" preserveAspectRatio="none"/></svg>`;
  return `<svg viewBox="${x + w / 2 - 480} ${Math.max(body.box[1], y - 150)} 960 580" preserveAspectRatio="xMidYMin slice">${cut(body.box, body.at)}${cut([x, y, w, h], face.moods.happy.open)}</svg>`;
}

/** 最後一頁的底圖：結局最後一張劇情圖，背景和人物在同一張拼圖裡，照原本的位置疊回去。 */
function farewell(): string {
  const { size: [w, h], sheet: [wide, tall], layers } = departure, href = assetUrl(assets.get('story/departure')!, 'full');
  const cut = (x: number, y: number, at: readonly number[], width: number, height: number) => `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${at[0]} ${at[1]} ${width} ${height}"><image href="${href}" width="${wide}" height="${tall}" preserveAspectRatio="none"/></svg>`;
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice">${cut(0, 0, [0, 0], w!, h!)}${layers.map(({ box: [x, y, width, height], at }) => cut(x!, y!, at, width!, height!)).join('')}</svg>`;
}

export function openCredits({ nav, stage }: ScreenContext): ScreenView {
  const next = takeNext(), { save } = openCampaign(), ended = next !== null || endingSeen(save), { calm } = stage;
  const shots = photos(save, ended), known = (wins: number, text: string) => ended || wins > 0 ? text : '？？？';
  const el = html(`<div class="film${calm ? ' calm' : ''}">
    <div class="film-sky" aria-hidden="true"><i class="film-day" style="background-image:url('${assetUrl(assets.get('title/sky')!, 'full')}')"></i><i class="film-night"></i><i class="film-shade"></i>${ended ? '<i class="film-last"></i>' : ''}</div>
    <div class="film-roll" tabindex="0" role="region" aria-label="製作名單內容" autofocus>
      <header class="film-head"><img src="${assetUrl(assets.get('title/logo')!, 'full')}" alt="星岸破魔團" draggable="false">${calm ? '<p>往下滑，看完整份名單</p>' : ''}</header>
      ${people('星岸破魔團', partnerOrder.map(hero => [ended || save.partners.includes(hero) ? heroes[hero].job : '？？？', ended || save.partners.includes(hero) ? heroes[hero].name : '？？？']))}
      ${people('十隻巨獸', roadOrder.map(id => [known(save[id].wins, bosses[id].place), known(save[id].wins, bosses[id].name)]))}
      ${ended ? `<div class="film-after"><h2>後來的大家</h2><ul>${shots.map(({ name, text }) => `<li>${name}：${text}</li>`).join('')}</ul></div>` : ''}
      ${chapters([...assets.values()], packages, roleFor(save, ended)).map(({ id, title, credits }) => `<section data-part="${id}"><h2>${title}</h2><dl class="credits">${credits.map(entry).join('')}</dl>
        ${id === 'program' ? '<p class="film-more"><a href="./licenses.txt" target="_blank" rel="noreferrer">程式套件的授權全文</a></p>' : ''}</section>`).join('')}
      <footer class="film-end"><p>${ended ? '謝謝你，陪她們走到這裡。' : '謝謝你來玩。'}</p><button class="go film-done"><b class="ol">${next ? '繼續' : '看完了'}</b></button></footer>
    </div>
    <div class="film-album" aria-hidden="true"></div>
    <button class="plate film-close" aria-label="${next ? '略過' : '關閉'}"><span class="plate-row">${icon(next ? 'skip' : 'close')}${next ? '略過' : '關閉'}</span></button>
  </div>`);
  const part = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const roll = part('.film-roll'), wall = part('.film-album'), night = part('.film-night'), day = part('.film-day');

  let left = false;
  const leave = () => { if (left) return; left = true; if (next) next(nav); else nav.back(); };
  part('.film-close').onclick = leave;
  part('.film-done').onclick = leave;

  // ── 相片：捲到哪裡就換哪一張。只給看的；報讀器讀名單裡的 .film-after，不會每換一張就被打斷 ──
  let shown = -1;
  // 最後一頁：相片收掉，換成全隊出發的那張圖。快到了才放進去，不跟前面的搶下載。
  const finale = el.querySelector<HTMLElement>('.film-last');
  function ending(left: number) {
    if (!finale) return;
    if (!finale.firstChild && left < roll.clientHeight * 5) finale.innerHTML = farewell();
    el.classList.toggle('over', left < roll.clientHeight * .55);
  }
  function photo(at: number) {
    if (at === shown || !shots[at]) return;
    shown = at;
    const one = shots[at], card = html(`<figure class="film-photo" data-photo="${one.id}" style="--lean:${at % 2 ? 1.6 : -1.8}deg"><span class="film-print">${backdrop(one.id)}${picture(one)}</span><figcaption><b>${one.name}</b><p>${one.text.split(/(?<=[。，])/).map(text => `<span>${text}</span>`).join('')}</p></figcaption></figure>`);
    for (const old of wall.querySelectorAll<HTMLElement>('.film-photo:not(.gone)')) { old.classList.add('gone'); setTimeout(() => old.remove(), calm ? 0 : 700); }
    wall.append(card);
    // 下一張先載好。
    const after = shots[at + 1];
    if (after && source(after)) new Image().src = source(after);
  }

  // ── 自己往上捲；玩家碰了就讓他自己捲，停手一下再接著走 ──
  let request = 0, last = 0, spot = 0, wait = openingMs;
  const held = { down: false };
  const pause = () => { wait = restMs; };
  function draw() {
    const room = Math.max(1, roll.scrollHeight - roll.clientHeight), done = Math.min(1, roll.scrollTop / room);
    photo(Math.min(shots.length - 1, Math.floor(done * shots.length)));
    ending(room - roll.scrollTop);
    night.style.opacity = String(Math.max(0, 1 - done * 1.15).toFixed(3));
    if (!calm) day.style.backgroundPositionX = `${(20 + done * 60).toFixed(2)}%`;
  }
  const step = (now: number) => {
    request = requestAnimationFrame(step);
    const ms = Math.min(100, now - (last || now));
    last = now;
    if (!calm && !el.closest('[inert]')) {
      // 位置不是自己捲到的：按了 End、Tab 到某個連結，或拖了捲軸。從那裡接著走。
      if (wait <= 0 && Math.abs(roll.scrollTop - spot) > 4) pause();
      if (wait > 0 || held.down) { if (!held.down) wait -= ms; spot = roll.scrollTop; }
      else { spot = Math.min(roll.scrollHeight - roll.clientHeight, spot + speed * ms / 1000); roll.scrollTop = spot; }
    }
    draw();
  };
  roll.addEventListener('pointerdown', () => { held.down = true; pause(); });
  const release = () => { if (held.down) { held.down = false; pause(); } };
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, release);
  for (const type of ['wheel', 'touchmove', 'keydown'] as const) roll.addEventListener(type, pause, { passive: true });
  // 手指甩動之後畫面還會滑一段，滑完才算停手。
  roll.addEventListener('scroll', () => { if (wait > 0) pause(); }, { passive: true });

  // 戰鬥和房間有自己的音樂，從那裡的設定打開時不換。
  const scored = !nav.path.some(id => id === 'battle' || id === 'room' || id === 'story');
  return {
    el,
    enter() {
      draw();
      request = requestAnimationFrame(step);
      // 外殼開好面板後會把音樂換回底下那個畫面的，所以晚一步再換。
      if (scored) setTimeout(() => { if (request) audio.music('ending'); });
    },
    dispose() {
      cancelAnimationFrame(request);
      request = 0;
      for (const type of ['pointerup', 'pointercancel'] as const) removeEventListener(type, release);
    },
  };
}
