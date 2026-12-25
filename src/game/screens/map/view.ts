import { heroes } from '../../../hunt/heroes';
import { type BossId, bosses } from '../../../hunt/roster';
import { audio } from '../../audio';
import { beast, kindIcon, kinds } from '../../battle/facts';
import { nextBoss, road, roadOrder } from '../../campaign/road';
import { openCampaign } from '../../campaign/store';
import { missingOffline, onOffline } from '../../offline/client';
import { expedition } from '../../port/depart';
import { homeButton } from '../../port/home';
import { assets, assetUrl, bosses as bossModels } from '../../shell/catalog';
import { settings } from '../../shell/settings';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { openHunt } from '../../story/before';
import { html, icon } from '../../ui/dom';
import { faceStyle } from '../forge/face';
import { chapterSigns, paintChart, routes, spots } from './chart';
import { affinity, chapterNames, firstPick, lights, lockText, loot, placeLine, records, relapse, stateOf } from './data';
import { requestFormation } from './request';
import './map.css';

/** 亮起演出多長（毫秒）。 */
const lighting = 2600;
// 離開地圖和編成之前記著看的是哪一隻。
let last: BossId | null = null;
// 去打一場再回來會重開地圖，盯著路徑的只留一個。
let watching = false;
/** 離開地圖（不是疊上編成、戰鬥或設定）就忘掉看到哪裡。 */
function forgetOnLeave(nav: ScreenContext['nav']) {
  if (watching) return;
  watching = true;
  const unwatch = nav.onChange(() => {
    if (nav.path.includes('map')) return;
    unwatch();
    watching = false;
    last = null;
    requestFormation(null);
  });
}

/** 新素材（會動的模型）做好的首領才不標「畫面製作中」。 */
const unfinished = (boss: BossId) => !bossModels.has(boss);
function figure(boss: BossId): string {
  const image = assets.get('scenes/harbor-foe-' + boss);
  return image ? `<img src="${assetUrl(image, 'full')}" alt="" draggable="false">` : beast(boss, 0);
}
const lockIcon = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="8" d="M19 30V21a13 13 0 0 1 26 0v9"/><rect fill="currentColor" x="11" y="28" width="42" height="30" rx="4"/></svg>';

export async function openMap({ nav, device }: ScreenContext): Promise<ScreenView> {
  const campaign = openCampaign();
  forgetOnLeave(nav);
  const { show: fresh, marks } = lights(campaign.save);
  // 一打開就記下亮過了：看到一半離開，下次也不重播。
  if (marks.length) campaign.update(save => ({ save: { ...save, hints: [...new Set([...save.hints, ...marks])] } }));
  const veiled = new Set(device.calm ? [] : fresh);
  let picked = fresh[0] ?? firstPick(campaign.save, last), alive = true, timer = 0;
  // 出發後按返回回來，還是停在同一隻。
  last = picked;

  const el = html(`<div class="map">
    <canvas class="map-chart" aria-hidden="true"></canvas>
    <div class="map-sea" aria-hidden="true">${Array.from({ length: 4 }, (_, i) => `<i class="map-cloud c${i}"></i>`).join('')}${Array.from({ length: 9 }, (_, i) => `<i class="map-wave w${i}"></i>`).join('')}</div>
    <svg class="map-routes" aria-hidden="true">${routes.map(([from, to]) => `<path data-from="${from}" data-to="${to}"/>`).join('')}</svg>
    ${chapterSigns.map(({ chapter, name }) => `<span class="map-chapter ch${chapter}" data-chapter="${chapter}"><b>${chapterNames[chapter]}</b><span>${name}</span></span>`).join('')}
    <div class="map-isles" role="group" aria-label="討伐地點">${roadOrder.map(id => `<button class="map-node" data-boss="${id}">
      <i class="map-ring" aria-hidden="true"></i><i class="map-beam" aria-hidden="true"></i>
      <span class="map-figure" aria-hidden="true">${figure(id)}</span><i class="map-mist" aria-hidden="true"></i>
      <span class="map-name">${bosses[id].short}</span><span class="map-flag" aria-hidden="true"></span></button>`).join('')}</div>
    <h1 class="map-title plate">${icon('map')}<b>世界地圖</b></h1>
    <section class="map-panel" aria-label="首領資料"></section>
    <button class="map-skip" hidden><span class="map-banner note"><b></b><em></em><small>點一下跳過</small></span></button>
  </div>`);
  const part = <T extends Element = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const canvas = part<HTMLCanvasElement>('.map-chart'), panel = part('.map-panel'), skip = part<HTMLButtonElement>('.map-skip');
  const nodes = new Map(roadOrder.map(id => [id, part<HTMLButtonElement>(`.map-node[data-boss="${id}"]`)]));
  el.append(homeButton(nav));

  /* ── 地點 ── */
  function mark() {
    const save = campaign.save, next = nextBoss(save);
    for (const [id, node] of nodes) {
      const state = veiled.has(id) ? 'locked' : stateOf(save, id);
      node.dataset.state = state;
      node.classList.toggle('veiled', veiled.has(id));
      node.classList.toggle('next', id === next && state === 'open');
      const missing = state !== 'locked' && missingOffline(id);
      node.classList.toggle('missing', missing);
      node.setAttribute('aria-pressed', String(id === picked));
      const flag = missing ? '未下載' : state === 'beaten' ? '✓' : state === 'locked' ? lockIcon : id === next ? '下一站' : '新';
      node.querySelector('.map-flag')!.innerHTML = flag;
      node.setAttribute('aria-label', `${bosses[id].name}，${state === 'locked' ? '未開放，' + lockText(save, id) : state === 'beaten' ? '已討伐' : '可以討伐'}${missing ? '，還沒下載完，現在不能出發' : ''}${unfinished(id) ? '，畫面製作中' : ''}`);
    }
    for (const path of el.querySelectorAll<SVGPathElement>('.map-routes path')) {
      const from = path.dataset.from as BossId, to = path.dataset.to as BossId;
      const open = !veiled.has(to) && stateOf(save, to) !== 'locked' && stateOf(save, from) !== 'locked';
      path.classList.toggle('open', open);
      path.classList.toggle('go', open && to === next);
    }
  }

  /* ── 首領頁 ── */
  function medal(element: number) {
    const kind = kinds[element]!;
    return `<i class="map-element" style="--m:var(--${kind});--m-lo:var(--${kind}-lo)">${icon(kindIcon[kind])}</i>`;
  }
  function draw() {
    const save = campaign.save, id = picked, boss = bosses[id], locked = veiled.has(id) || stateOf(save, id) === 'locked';
    const head = `<header><h2>${boss.name}</h2><p>${placeLine(id)}${!locked && relapse(save, id) ? '<b class="map-relapse">　殘留能量復發</b>' : ''}</p></header>`;
    const art = `<div class="map-portrait ch${road[id].chapter}${locked ? ' hidden-beast' : ''}">${figure(id)}
      ${locked ? `<i class="map-bigLock">${lockIcon}</i>` : ''}${unfinished(id) ? '<em class="map-wip">畫面製作中</em>' : ''}</div>`;
    if (locked) {
      // 正在亮起的首領已經開放了，不寫條件，也不給跳走的按鈕。
      const opening = veiled.has(id), next = opening ? null : nextBoss(save);
      panel.innerHTML = `${head}${art}<p class="map-locked">${opening ? '' : lockIcon}<span>${opening ? '霧正在散開……' : lockText(save, id)}</span></p>
        ${next && next !== id ? `<div class="map-actions"><button class="go map-jump" autofocus><b class="ol">看下一站：${bosses[next].short}</b></button></div>` : ''}`;
      const jump = panel.querySelector<HTMLButtonElement>('.map-jump');
      if (jump) jump.onclick = () => { select(next!); nodes.get(next!)!.focus({ preventScroll: true }); };
      return;
    }
    const { weak, resist } = affinity(id), gear = loot(save, id), crew = save.party.slice(0, save.team);
    const blade = gear.forged ? '已打造' : gear.ready ? '可以打造了' : '';
    panel.innerHTML = `${head}<div class="map-scroll">${art}
      <p class="map-affinity"><span>${medal(weak.element)}<b>弱點　${weak.name}</b><small>傷害 ＋${weak.percent}%</small></span><span class="resist">${medal(resist.element)}<b>抗性　${resist.name}</b><small>傷害 −${resist.percent}%</small></span></p>
      <p class="map-tip">${icon('hint')}<span>${boss.hint}</span></p>
      <dl class="map-records">${records(save, id).map(({ label, value, unit }) => `<div><dt>${label}</dt><dd>${value}<small>${unit}</small></dd></div>`).join('')}</dl>
      <div class="map-loot" role="group" aria-label="戰利品">
        <p><i>素材</i><span>${gear.ore.name}<b>×${gear.ore.have}</b></span><span>${gear.core.name}<b>×${gear.core.have}</b></span></p>
        <p><i>鍛造</i><span>${gear.blade}</span>${blade ? `<em>${blade}</em>` : ''}</p>
        <p><i>被動</i><span>${gear.passive}</span><em>${gear.learned ? '已學會' : '討伐 3 次學會'}</em></p></div></div>
      <div class="map-actions">
        ${nav.has('formation') ? `<button class="plate map-team"><span>調整隊伍</span></button>` : ''}
        <button class="go map-depart" autofocus><span class="map-crew" aria-hidden="true">${crew.map(hero => `<i style="${faceStyle(hero)}"></i>`).join('')}</span><b class="ol">用上次的隊伍出發</b></button>
      </div>`;
    const depart = panel.querySelector<HTMLButtonElement>('.map-depart')!, team = panel.querySelector<HTMLButtonElement>('.map-team');
    depart.setAttribute('aria-label', `用上次的隊伍出發：${crew.map(hero => heroes[hero].name).join('、')}`);
    if (missingOffline(id)) {
      depart.disabled = true;
      depart.closest('.map-actions')!.before(html('<p class="map-missing" role="status">還沒下載完，連上網路才能出發。</p>'));
    }
    depart.onclick = () => {
      // 對話和戰場還在載入時先鎖住，免得連點或換一隻。
      if (el.inert) return;
      el.inert = true;
      campaign.update(now => ({ save: { ...now, target: id } }));
      void openHunt(nav, { setup: { ...expedition(campaign.save, Math.floor(Math.random() * 2 ** 31)), boss: id, autoFollow: settings.autoFollow } }, campaign).finally(() => { el.inert = false; });
    };
    if (team) team.onclick = () => {
      campaign.update(now => ({ save: { ...now, target: id } }));
      requestFormation({ boss: id });
      nav.open('formation');
    };
  }
  function select(id: BossId) {
    last = picked = id;
    mark();
    draw();
  }
  for (const [id, node] of nodes) node.onclick = () => select(id);

  /* ── 版面：畫布、地點和航線都照首領頁左邊剩下的大小排 ── */
  function layout() {
    const width = el.clientWidth, height = el.clientHeight;
    if (!width || !height) return;
    const area = panel.offsetLeft - 4;
    const scale = Math.min(2, devicePixelRatio * el.getBoundingClientRect().width / width);
    paintChart(canvas, width, height, area, scale);
    el.style.setProperty('--area', `${area}px`);
    el.style.setProperty('--s', Math.min(1.25, Math.max(.84, Math.min(area / 544, height / 390))).toFixed(3));
    const at = (id: BossId) => [spots[id][0] * area, spots[id][1] * height] as const;
    // 很窄的螢幕上，最左邊的地點往內靠，按鈕才不會超出畫面。
    for (const [id, node] of nodes) { const [x, y] = at(id); node.style.left = `${Math.max(node.offsetWidth / 2 + 4, x).toFixed(1)}px`; node.style.top = `${y.toFixed(1)}px`; }
    for (const path of el.querySelectorAll<SVGPathElement>('.map-routes path')) {
      const [ax, ay] = at(path.dataset.from as BossId), [bx, by] = at(path.dataset.to as BossId);
      // 稍微彎一點，看起來是手畫的航線。
      path.setAttribute('d', `M${ax} ${ay + 6}Q${(ax + bx) / 2 + (by - ay) * .16} ${(ay + by) / 2 - (bx - ax) * .16 + 6} ${bx} ${by + 6}`);
    }
    for (const sign of el.querySelectorAll<HTMLElement>('.map-chapter')) {
      const { at: [x, y] } = chapterSigns[Number(sign.dataset.chapter) - 1]!;
      // 窄螢幕上不讓章節牌超出左右。
      const half = sign.offsetWidth / 2 + 10;
      sign.style.left = `${Math.max(half, Math.min(area - half, x * area))}px`; sign.style.top = `${y * height}px`;
    }
  }
  let size = '';
  const resized = new ResizeObserver(() => {
    const now = `${el.clientWidth}x${el.clientHeight}/${el.getBoundingClientRect().width}`;
    if (now !== size) { size = now; layout(); }
  });
  resized.observe(el);

  /* ── 新首領亮起 ── */
  function reveal() {
    if (!veiled.size) return;
    clearTimeout(timer);
    veiled.clear();
    delete el.dataset.lighting;
    skip.hidden = true;
    for (const id of fresh) nodes.get(id)!.classList.remove('lighting');
    mark();
    draw();
    panel.querySelector<HTMLButtonElement>('[autofocus]')?.focus({ preventScroll: true });
  }
  function celebrate() {
    if (!veiled.size || !alive) return;
    el.dataset.lighting = '';
    skip.hidden = false;
    skip.querySelector('b')!.textContent = '新的討伐開放了！';
    skip.querySelector('em')!.textContent = fresh.map(id => bosses[id].short).join('、');
    for (const id of fresh) {
      const node = nodes.get(id)!;
      node.classList.add('lighting');
      node.classList.remove('veiled');
    }
    for (const path of el.querySelectorAll<SVGPathElement>('.map-routes path')) if (veiled.has(path.dataset.to as BossId)) path.classList.add('open', 'drawing');
    skip.focus({ preventScroll: true });
    audio.play('map-light');
    timer = window.setTimeout(reveal, lighting);
  }
  skip.onclick = reveal;

  mark();
  draw();
  // 斷線、連上或下載完一隻：標示跟著換。其他時候不重畫，免得打斷操作。
  let missing = roadOrder.filter(id => missingOffline(id)).join();
  const recheck = () => {
    const now = roadOrder.filter(id => missingOffline(id)).join();
    if (now === missing || veiled.size || el.inert) return;
    missing = now;
    mark();
    draw();
  };
  const unwatchOffline = onOffline(recheck);
  addEventListener('online', recheck);
  addEventListener('offline', recheck);
  return {
    el,
    enter() {
      requestFormation(null);
      celebrate();
    },
    dispose() {
      alive = false;
      clearTimeout(timer);
      resized.disconnect();
      unwatchOffline();
      removeEventListener('online', recheck);
      removeEventListener('offline', recheck);
    },
  };
}
