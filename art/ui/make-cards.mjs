// 產生 cards.svg（示意頁用）和 src/assets/cards（遊戲用）：五種牌的牌面。用法：node art/ui/make-cards.mjs
// 每種牌有四個分辨方法：主色、明暗、中央圖案、圖案後面的底座形狀和底紋。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const kinds = {
  fire: { socket: 'M44 17C60 17 71 30 71 47 71 64 59 76 44 76S17 64 17 47C17 30 28 17 44 17Z', pattern: '<path d="M4 88Q14 70 24 86 34 66 44 86 54 66 64 86 74 70 84 88V100H4Z" fill="var(--fire-hi)" opacity=".42"/>' },
  ice: { socket: 'M44 14 72 30V63L44 79 16 63V30Z', pattern: '<path d="M4 4H36L4 44ZM84 98V56L50 98ZM4 98 20 74 28 98Z" fill="var(--ice-hi)" opacity=".5"/>' },
  thunder: { socket: 'M44 11 79 46.500 44 82 9 46.500Z', pattern: '<path d="M4 20 16 12 12 24 28 14 24 4H4ZM84 74 70 84 74 72 58 88 62 98H84Z" fill="#fff" opacity=".55"/>' },
  dark: { socket: 'M18 20H70V72H18Z', pattern: '<g fill="none" stroke="var(--dark-hi)" stroke-width="2.500" opacity=".5"><circle cx="8" cy="96" r="14"/><circle cx="8" cy="96" r="24"/><circle cx="8" cy="96" r="34"/><circle cx="80" cy="8" r="12"/><circle cx="80" cy="8" r="21"/></g>' },
  fifth: { socket: 'M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', pattern: '<path d="M4 80Q14 72 24 80T44 80 64 80 84 80V86Q74 94 64 86T44 86 24 86 4 86ZM4 92Q14 84 24 92T44 92 64 92 84 92V100H4Z" fill="var(--fifth-hi)" opacity=".5"/>' },
};
const body = 'M10 2H78L86 10V92L78 100H10L2 92V10Z', face = 'M13 6H75L82 13V88L75 95H13L6 88V13Z', icon = { fire: 'fire', ice: 'ice', thunder: 'thunder', dark: 'dark', fifth: 'tide' };
const out = ['<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">', '<!-- 由 make-cards.mjs 產生，請改產生器。牌面 88×106，圖案取自 icons.svg。 -->', '<defs>',
  `<clipPath id="c-face"><path d="${face}"/></clipPath>`,
  '<linearGradient id="c-rim" x2=".3" y2="1"><stop stop-color="#fff"/><stop offset=".5" stop-color="#ffeec2"/><stop offset="1" stop-color="#d79a3a"/></linearGradient>',
  '<linearGradient id="c-gold" x2=".3" y2="1"><stop stop-color="#fffbd8"/><stop offset=".4" stop-color="#ffc93d"/><stop offset=".6" stop-color="#a65b10"/><stop offset="1" stop-color="#ffe184"/></linearGradient>',
  '<linearGradient id="c-gloss" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient>',
  ...Object.keys(kinds).map(k => `<linearGradient id="c-${k}" x2=".25" y2="1"><stop stop-color="var(--${k}-hi)"/><stop offset=".28" stop-color="var(--${k})"/><stop offset="1" stop-color="var(--${k}-lo)"/></linearGradient>`), '</defs>'];
for (const [k, { socket, pattern }] of Object.entries(kinds)) out.push(`<symbol id="card-${k}" viewBox="1 1 86 105">
<path d="M10 6H78L86 14V97L78 105H10L2 97V14Z" fill="var(--${k}-lo)"/><path d="${body}" fill="var(--ink)"/><path d="M11 3.500H77L84.500 11V91L77 98.500H11L3.500 91V11Z" fill="url(#${k === 'fifth' ? 'c-gold' : 'c-rim'})"/><path d="${face}" fill="url(#c-${k})"/>
<g clip-path="url(#c-face)">${pattern}</g>
<path d="${socket}" fill="var(--${k}-lo)" opacity="${k === 'thunder' ? '.62' : '.6'}"/><path d="${socket}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
<g color="var(--ink)" stroke="var(--ink)" stroke-width="7" stroke-linejoin="round"><use href="#i-${icon[k]}" x="15" y="18" width="58" height="58" style="--cut:transparent"/></g><g color="#fff" style="--cut:var(--${k})"><use href="#i-${icon[k]}" x="15" y="18" width="58" height="58"/></g>
<path d="M13 6H75L82 13V24C60 34 30 34 6 24V13Z" fill="url(#c-gloss)" opacity=".7"/></symbol>`);
out.push('</svg>'); writeFileSync(new URL('./cards.svg', import.meta.url), out.join('\n') + '\n');

// 遊戲用的成品：每種牌一個獨立檔案，顏色和圖案都寫死在裡面，瀏覽器才能整張快取，28 張一起動也不卡。
const token = Object.fromEntries([...readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').matchAll(/(--[\w-]+):\s*(#[0-9a-f]+)/g)].map(m => [m[1], m[2]]));
const solid = text => text.replace(/var\((--[\w-]+)(?:,[^)]*)?\)/g, (_, name) => token[name]);
const icons = readFileSync(new URL('./icons.svg', import.meta.url), 'utf8');
const glyph = (name, color, cut) => icons.match(new RegExp(`<symbol id="i-${name}"[^>]*>(.*?)</symbol>`, 's'))[1].replaceAll('currentColor', color).replace(/var\(--cut[^)]*\)/g, cut);
const label = { fire: '火牌', ice: '冰牌', thunder: '雷牌', dark: '暗牌', fifth: '第五種牌（潮）' };
for (const [k, { socket, pattern }] of Object.entries(kinds)) {
  const gradient = (id, stops) => `<linearGradient id="${id}" x2=".3" y2="1">${stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient>`;
  const rim = k === 'fifth' ? [[0, '#fffbd8'], [.4, '#ffc93d'], [.6, '#a65b10'], [1, '#ffe184']] : [[0, '#fff'], [.5, '#ffeec2'], [1, '#d79a3a']];
  const place = 'transform="translate(15 18) scale(.90625)"';
  const card = solid(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="1 1 86 105" width="172" height="210"><defs><clipPath id="f"><path d="${face}"/></clipPath>${gradient('r', rim)}${gradient('b', [[0, `var(--${k}-hi)`], [.28, `var(--${k})`], [1, `var(--${k}-lo)`]])}<linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient></defs>
<path d="M10 6H78L86 14V97L78 105H10L2 97V14Z" fill="var(--${k}-lo)"/><path d="${body}" fill="var(--ink)"/><path d="M11 3.500H77L84.500 11V91L77 98.500H11L3.500 91V11Z" fill="url(#r)"/><path d="${face}" fill="url(#b)"/><g clip-path="url(#f)">${pattern}</g>
<path d="${socket}" fill="var(--${k}-lo)" opacity=".6"/><path d="${socket}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
<g ${place} stroke="var(--ink)" stroke-width="8" stroke-linejoin="round">${glyph(icon[k], token['--ink'], 'none')}</g><g ${place}>${glyph(icon[k], '#fff', token['--' + k])}</g>
<path d="M13 6H75L82 13V24C60 34 30 34 6 24V13Z" fill="url(#g)" opacity=".7"/></svg>
`);
  const folder = new URL(`../../src/assets/cards/${k}/`, import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL('card.svg', folder), card);
  writeFileSync(new URL('asset.json', folder), JSON.stringify({
    id: 'cards/' + k, use: `手牌牌面：${label[k]}`, scene: 'crab', kind: 'image',
    files: { full: { file: 'card.svg', width: 172, height: 210 } },
    source: { kind: 'original', method: '以程式畫的向量圖，圖案取自共用圖示', record: 'art/ui/make-cards.mjs' },
    license: { name: '專案自製', terms: '供本遊戲使用' },
  }, null, 2) + '\n');
}
