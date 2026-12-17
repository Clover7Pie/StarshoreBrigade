import { commissions } from './commissions';
import chart from './world-chart.svg?raw';
import { bosses, type BossId } from './roster';

// 座標以海圖的寬高百分比表示。名冊決定有哪些委託，這裡只處理地理位置。
const sites: Record<BossId, [number, number]> = {
  frost: [22, 16], thunder: [53, 14], stone: [83, 19],
  lava: [13, 43], forest: [40, 40], silk: [68, 39], eclipse: [86, 60],
  sand: [22, 70], crab: [48, 81], dragon: [74, 84],
};

export function questViews(map: boolean) {
  return `<div class="questViews" role="group" aria-label="委託檢視">
    <button data-go="board" aria-pressed="${!map}">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M2 3H11V11H2ZM13 3H22V11H13ZM2 13H11V21H2ZM13 13H22V21H13Z"/></svg>委託看板</button>
    <button data-go="map" aria-pressed="${map}">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22"/></svg>世界地圖</button>
  </div>`;
}

function marker(id: BossId, selected: string, map: boolean) {
  const { name, place } = bosses[id];
  const [x, y] = sites[id];
  const attrs = map ? `class="mapPin" style="left:${x}%;top:${y}%"` : 'class="bossCard"';
  return `<button ${attrs} data-kind="${id}" data-go="boss" aria-pressed="${id === selected}">
    ${commissions.bossPortrait(id)}<b>${name}</b><small>${place}</small></button>`;
}

export function boardCards(selected: string) {
  return `<div class="bosses${commissions.ids.length > 2 ? ' fullBoard' : ''}" role="group" aria-label="選擇討伐委託">
    ${commissions.ids.map(id => marker(id, selected, false)).join('')}
  </div>`;
}

export function drawMap(atlas: HTMLElement, selected: BossId | null) {
  atlas.hidden = !selected;
  if (!selected) {
    atlas.replaceChildren();
    return;
  }
  if (!atlas.hasChildNodes()) {
    atlas.innerHTML = chart + commissions.ids.map(id => marker(id, selected, true)).join('');
  }
  for (const pin of atlas.querySelectorAll<HTMLButtonElement>('.mapPin')) {
    pin.setAttribute('aria-pressed', String(pin.dataset.kind === selected));
  }
  atlas.querySelector('#sea-course')!.setAttribute('href', '#route-' + selected);
}
