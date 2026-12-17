import type { BossStage } from '../../commissions';

const shells = ['#c88a4a', '#e8ac55', '#f3c658', '#ffe899'];
const crests = ['#e2ac65', '#efca75', '#fff2a8', '#fff6d4'];

function tail(turn: number, index: number, form: number) {
  const plate = 'M-9-2L-12-21 -5-28 11-24 14-11 7 1Z';
  const route = 'M0 6C25-35 30-83 4-133 -13-167-50-167-61-139';
  return `<g class="limb sandTail" data-sand-tail="${index + 1}" style="--tail-delay:${index * -.27}s">
    <g transform="translate(${770 + 41 * index} ${220 + index * 7}) rotate(${turn}) scale(${.9 + index * .06})">
      <path d="${route}" fill="none" stroke="#302139" stroke-width="23"/>
      <path d="${route}" fill="none" stroke="url(#sandCarapace)" stroke-width="17"/>
      ${[[10, -16, 25], [19, -40, 12], [20, -65, -6], [14, -91, -21], [2, -114, -37], [-15, -136, -65], [-39, -144, -99]].map(([x,y,angle]) =>
        `<path d="${plate}" transform="translate(${x} ${y}) rotate(${angle})" fill="url(#sandCarapace)"/>`
      ).join('')}
      <path d="M-47-151Q-82-153-77-125L-96-111Q-67-110-59-128L-57-135Z" fill="${crests[form]}"/>
      <path d="M-65-140 -69-127 -84-117" stroke="#fff0aa" stroke-width="2" fill="none"/>
    </g>
  </g>`;
}

function pincer(far: boolean) {
  const offset = far ? 'translate(-63 5) scale(1.10 .83)' : 'translate(4 11)';
  return `<g class="limb sandClaw"><g transform="${offset}">
    <path d="M710 225 670 230 649 257 610 264 600 249 628 221 682 207Z" fill="url(#sandCarapace)"/>
    <path d="M645 250Q624 271 595 274 561 268 547 247Q560 239 574 243L602 253 596 236Q578 230 575 215L605 217Q635 226 645 250Z" fill="url(#sandCarapace)"/>
    <path d="M553 247 570 248 601 259 615 253M581 221 602 224 615 237" fill="none" stroke="#fff2ad" stroke-width="2"/>
  </g></g>`;
}

function body(form: number) {
  const gold = shells[form], crest = crests[form];
  return `<g data-sand-form="${form}" stroke="#33213b" stroke-width="2.8" stroke-linejoin="round">
    <defs>
      <linearGradient id="sandCarapace" x1="0" y1="0" x2=".32" y2="1"><stop stop-color="${crest}"/><stop offset=".37" stop-color="${gold}"/><stop offset=".72" stop-color="#a76043"/><stop offset="1" stop-color="#49274b"/></linearGradient>
      <linearGradient id="sandPlate" x2=".23" y2="1"><stop stop-color="${crest}"/><stop offset=".28" stop-color="${gold}"/><stop offset="1" stop-color="#683856"/></linearGradient>
      <radialGradient id="sandCrest"><stop stop-color="#fff4b0"/><stop offset="1" stop-color="#ff9c50" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="766" cy="290" rx="235" ry="30" fill="#513557" stroke="none" opacity=".48"/>
    ${tail(-25, 0, form)}${tail(0, 1, form)}${tail(24, 2, form)}
    ${[0,1,2,3].map(i => `<g class="limb" opacity="${.85 + i * .05}"><path d="M${746 + i*31} ${226 - i*2}l28 9 19 34-6 19 27 17-12-22 8-19-18-39-29-16z" fill="url(#sandCarapace)"/><path d="M${766+i*31} ${230-i*2}l26 6 18 29" fill="none" stroke="${gold}" stroke-width="2.5"/></g>`).join('')}
    ${pincer(true)}
    <path d="M650 203Q672 171 724 166 776 151 833 169L883 193 882 221Q845 249 790 245L714 237 677 233Z" fill="url(#sandCarapace)"/>
    ${[0,1,2,3].map(i => `<path d="M${707 + i*34} ${178 - i*3}q22-13 33 0l15 20-11 29-29 5-16-25z" fill="url(#sandPlate)"/><path d="M${711+i*34} ${181-i*3}l20-6 16 16" stroke="${crest}" stroke-width="2" fill="none"/>`).join('')}
    <path d="M661 188Q680 174 711 186L730 205 711 228 667 222 643 208Z" fill="url(#sandPlate)"/>
    <path d="M648 202 660 196 665 206 655 213ZM669 201 681 195 687 204 677 212Z" fill="#56457a"/>
    <circle cx="660" cy="203" r="3" fill="#d5ffff" stroke="none"/><circle cx="681" cy="201" r="3" fill="#d5ffff" stroke="none"/>
    <path d="M651 212 641 221 659 226 672 214M677 216 669 228 688 226 697 212" fill="${gold}"/>
    ${pincer(false)}
    ${form > 0 ? `<g fill="none" stroke="#fff0a5" opacity="${.44 + form*.16}"><path d="M710 197l13-7 11 7-10 6z M751 191l13-7 11 7-10 6z M789 189l13-7 11 7-10 6z M827 191l13-7 11 7-10 6z"/><path d="M723 190v18m41-24v17m38-19v18m38-16v18"/></g>` : ''}
    ${form > 1 ? `<ellipse cx="778" cy="202" rx="127" ry="55" opacity="${form*.19}" fill="url(#sandCrest)" stroke="none"/><path d="M683 183 703 156 725 166 747 144 775 160 798 139 829 163 849 153 870 187" fill="none" stroke="${crest}" stroke-width="5"/>` : ''}
    ${form === 3 ? '<path d="M702 145l13-21 8 15 28-31 3 25 27-37 11 36 22-23 2 29 28-13-10 23" fill="none" stroke="#fff1ab" opacity=".82" stroke-width="3"/>' : ''}
  </g>`;
}

function background(form: number, wave: number) {
  return `<g>
    <defs><linearGradient id="sandSky" x2="0" y2="1"><stop stop-color="${['#403659','#544064','#6e4b64','#5d3652'][form]}"/><stop offset="1" stop-color="${['#edb983','#eabb75','#f3b153','#f6a353'][form]}"/></linearGradient><linearGradient id="sandDune" x2=".2" y2="1"><stop stop-color="#e9b777"/><stop offset="1" stop-color="#76476a"/></linearGradient></defs>
    <rect width="1000" height="350" fill="url(#sandSky)"/>
    <circle cx="${810 - form*21}" cy="78" r="${43 + 8*form}" fill="#ffe4a1" opacity=".8"/>
    <path d="M0 181Q178 111 318 175T644 168 1000 156V350H0Z" fill="#a8727e"/>
    <path d="M0 225Q233 129 448 217T796 199Q906 167 1000 182V350H0Z" fill="url(#sandDune)"/>
    <g fill="#665363" stroke="#ac8580" stroke-width="2" opacity=".88">
      <path d="M45 202 59 119 52 113 52 98 95 100 94 116 86 125 88 202Z M102 203 114 152 148 149 150 205Z M33 106 35 92 110 95 104 107Z"/>
      <path d="M239 178h34l5-94h-31zM223 89h72l-3-14h-60z M314 186 339 124 375 124 385 193Z M227 194l91-3 5 16-111 1Z"/>
      <path d="M888 194 889 107 912 102 924 195Z M944 192 947 129 942 120 979 116 982 127 969 136 985 190Z"/>
    </g>
    <g fill="#d3a675" opacity=".65"><path d="M62 142h20v5H61zM255 110h15v4h-15zM354 148l12 8-4 5-14-7Z M896 134h15l1 5h-16z"/></g>
    <path d="M0 255Q134 223 269 267T537 250Q719 185 1000 250V350H0Z" fill="url(#sandDune)" opacity=".96"/>
    <path class="sandDrift" d="M-50 273Q153 203 434 271T1060 250 M-80 320Q310 248 484 301T1090 294" fill="none" stroke="#ffd59d" stroke-width="2.3" opacity=".42"/>
    <g class="sandRush" fill="#ffe3a4">${Array.from({length: 31}, (_, i) => `<ellipse cx="${(i*137 + wave*17)%1000}" cy="${70 + (i*47)%264}" rx="${1 + i%7}" ry="${.65 + (i%4)*.29}" opacity="${.17 + (i%5)*.12}"/>`).join('')}</g>
    <path d="M24 299l26-13 46 4 18 12-39 6Z M157 336l84-22 56 10 9 12-67 8Z M888 319l34-12 64 4 17 11-52 13Z" fill="#805c76" opacity=".7"/>
  </g>`;
}

export const sandStage: BossStage = { body, background, color: '#ffd18b', viewBox: '492 0 514 350' };
