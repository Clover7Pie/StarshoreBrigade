import type { BossStage } from '../../commissions';

const gold = ['#dda453', '#f1b64f', '#ffd364', '#ffe481'];
const glare = ['#ffe6aa', '#fff0aa', '#fff5c3', '#fffbe7'];
const shades = ['#684559', '#684576', '#503875', '#49307b'];

function feathers(form: number, far = false) {
  const spread = far ? -18 : 0;
  return Array.from({ length: 8 }, (_, i) => {
    const x = 825 + i * 17, y = 41 + i * (10 - form);
    const color = i % 3 === 0 ? glare[form] : gold[form];
    return `<path fill="url(#thunderWing)" d="M776 172Q${x - 29} ${y + 18} ${x} ${y + spread}l13 -7-13 36q-23 33-72 68Z"/>
      <path fill="${color}" stroke-width="1.2" d="M${x - 25} ${y + 37 + spread}l16 -24 16 -13-11 24-25 26Z"/>`;
  }).join('');
}

function body(form: number) {
  return `<g data-thunder-form="${form}" class="thunderBird" stroke="#2b2339" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="thunderWing" x1="0" y1="1" x2=".8" y2="0"><stop stop-color="${shades[form]}"/><stop offset=".48" stop-color="${gold[form]}"/><stop offset="1" stop-color="${glare[form]}"/></linearGradient>
      <linearGradient id="thunderChest" x1=".58" y1="0" x2=".3" y2="1"><stop stop-color="${glare[form]}"/><stop offset=".52" stop-color="${gold[form]}"/><stop offset="1" stop-color="#815743"/></linearGradient>
      <radialGradient id="thunderHalo"><stop stop-color="#fffde5" stop-opacity=".61"/><stop offset="1" stop-color="#ffc369" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="782" cy="152" rx="${112 + form * 21}" ry="${82 + form * 18}" fill="url(#thunderHalo)" stroke="none" opacity="${.22 + form * .2}"/>
    <g class="limb thunderFar" transform="translate(28 -12) rotate(-24 762 154)" opacity=".84">
      ${feathers(form, true)}
      <path fill="url(#thunderWing)" d="M741 158Q749 101 840 36l-9 26 18-12-15 36q-9 30-65 90Z"/>
    </g>
    <g class="thunderTail">
      <path fill="url(#thunderWing)" d="M752 181q95-4 190 49l40 1-33 16-58-3 52 19-22 11-70-12 29 25-40 2-106-62Z"/>
      <path fill="none" stroke="${glare[form]}" stroke-width="2" d="m797 213 103 32m-88-20 57 34"/>
    </g>
    <path fill="url(#thunderChest)" d="M678 127q31-26 67 9 54 9 100 59-23 37-62 37-53 10-92-9-47-19-49-56-7-29 36-40Z"/>
    <path fill="${shades[form]}" d="M648 173q21 12 44 14 13 14 37 13l-27 11 47 7-14 11-35-8q-41-13-52-48Z"/>
    <g class="limb thunderNear">
      ${feathers(form)}
      <path fill="url(#thunderWing)" d="M711 175Q739 105 827 57l38-11-23 28 33-23-21 38 26-14-30 51-33 28 18 4-34 25q-55 27-90-8Z"/>
      <path fill="none" stroke="${glare[form]}" stroke-width="2.4" d="M743 174q36-50 106-96m-91 102q41-35 93-55m-79 58 44-22"/>
    </g>
    <path fill="url(#thunderChest)" d="M680 132q-19-24-51-12l-16-24 8 29-28-10 15 20q-43 9-54 28l11 11 30-3 6 10 24 1 19 14q29-4 50-41Z"/>
    <path fill="#fff4bf" d="m555 163 34-17 27 2-13 13-17 3-19 15-2-9Z"/>
    <path fill="#34234e" stroke="none" d="m611 142 17-5 18 2-24 8Z"/>
    <path fill="#fffce3" stroke="none" d="m617 142 13-4-3 7-8 1Z"/>
    <path fill="#bc8136" d="M712 218q8 11-1 25l-22 19 16 4 16-8-6 12 13 2 13-18 12-20m37-14q9 12 0 23l-10 9 6 9 13-11 4 9 9-3 7-17"/>
    <path class="thunderRune" fill="none" stroke="#fffbe6" stroke-width="3.5" opacity="${[0, .34, .74, 1][form]}" d="m738 148 38-26-9 26 35-16-32 40 5-20-24 10m-82-22 12 8-13 12"/>
    <path class="thunderCrown" fill="none" stroke="${glare[form]}" stroke-width="3" stroke-dasharray="3 5 12 5" opacity="${form === 3 ? 1 : 0}" d="M579 122q27-50 81-34 34 9 44 40"/>
  </g>`;
}

function background(form: number, wave: number) {
  const storm = [
    'M1000 30 916 60l40 8-75 57 37-43-35-5 47-51',
    'M625 0 580 39l22 8-59 63 28-56-30-4 35-50',
    'M345 14 311 43l19 14-66 65 36-61-20-8 26-33',
  ];
  return `<defs>
    <linearGradient id="thunderSky" x2="0" y2="1"><stop stop-color="${shades[form]}"/><stop offset=".62" stop-color="#334867"/><stop offset="1" stop-color="#c38268"/></linearGradient>
    <linearGradient id="thunderCliff" x2=".12" y2="1"><stop stop-color="#50506d"/><stop offset="1" stop-color="#201b36"/></linearGradient>
  </defs>
  <path fill="url(#thunderSky)" d="M0 0H1000V350H0Z"/>
  <g class="thunderCloud" fill="#24263f" opacity=".85">
    <path d="M0 8q59-12 113 5t136 2q69-22 151-8l40 22-104 8-91 34L111 61 0 69Z"/>
    <path d="M433 0h567v58l-122 5-91-20-95 27-136-21-142-7Z"/>
  </g>
  <path fill="#5a6480" d="m0 226 94-65 85 11 60-27 92 45 94-57 102 59 73-64 75 40 84-78 113 100 128-70v126H0Z"/>
  <g class="thunderLightning" fill="#fff5b0" opacity="${.45 + form * .14}">
    ${storm.slice(0, form < 1 ? 1 : form).map((path, i) =>
      `<path d="${path}" transform="translate(${(wave + i) % 4 * 7} 0)"/>`).join('')}
  </g>
  <path fill="url(#thunderCliff)" d="m0 269 153-33 146 28 121-20 123 15 73-20 174 28 95-32 115 24v91H0Z"/>
  <path fill="#6c6078" d="m535 293 85-36 113 8 55-7 101 14 72 32-85 14-87-13-139 10-75-5Z"/>
  <g class="thunderWind" fill="none" stroke="#f6c897" stroke-linecap="round" opacity=".46">
    <path d="M0 183q128 5 239-28m-189 38q161 14 309-25m-48 53q144 3 249-33m291-5 149-25" stroke-width="2"/>
    <path d="M20 213 141 200M438 171l103-15m233 55 196-24m-269-32 109-21" stroke-width="1"/>
  </g>`;
}

export const thunderStage: BossStage = { body, background, color: '#ffdd85' };
