import type { BossStage } from '../../commissions';
import { mountThreads } from './threads';

const shells = ['#705384', '#7c4ca0', '#994db2', '#ad5ce4'];
const glow = ['#d6a2fe', '#f4a7f7', '#ff8edc', '#ffd2fa'];

function legs(form: number, far: boolean) {
  const spread = 4 * form;
  return Array.from({ length: 4 }, (_, i) => {
    const hip = 645 + 46 * i, knee = hip + (i - 1.5) * (25 + spread), foot = knee + (i - 1.5) * (33 + spread);
    const rise = i % 2 ? 10 : 0, y = (far ? 79 : 159) - rise;
    const tip = far ? 125 + 17 * i : 263 + (3 - i) * 9;
    return `<g class="limb silkLeg" opacity="${far ? .72 : 1}">
      <path fill="#251831" d="M${hip - 10} 166Q${knee - 14} ${y + 27} ${knee} ${y}l14 14L${foot + 8} ${tip - 9} ${foot} ${tip} ${knee + 3} ${y + 30} ${hip + 9} 184Z"/>
      <path fill="${shells[form]}" d="M${hip - 6} 170 ${knee} ${y + 1} l8 15L${hip + 7} 170Z"/>
      <path fill="none" stroke="${glow[form]}" stroke-width="2" opacity="${.35 + form * .15}" d="M${knee + 3} ${y + 14} ${foot - 5} ${tip - 22}"/>
    </g>`;
  }).join('');
}

function body(form: number) {
  const shell = shells[form], light = glow[form];
  const facets = Array.from({ length: form + 3 }, (_, i) => {
    const x = 729 + i * 19, y = 122 - (i % 3) * 8;
    return `<path d="m${x} ${y} 11-14 9 17-8 12Z" fill="${light}" opacity="${.36 + form * .14}"/>`;
  }).join('');
  return `<g data-silk-form="${form}" class="silkSpider" stroke="#1e142b" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="silkArmor" x1=".1" y1=".2" x2=".65" y2="1"><stop stop-color="${shell}"/><stop offset=".44" stop-color="#524063"/><stop offset="1" stop-color="#211726"/></linearGradient>
      <radialGradient id="silkEyeLight"><stop stop-color="#fff4ff"/><stop offset=".4" stop-color="${light}"/><stop offset="1" stop-color="#bb37bc" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="758" cy="282" rx="228" ry="25" fill="#191525" stroke="none" opacity=".46"/>
    ${legs(form, true)}
    <path fill="url(#silkArmor)" d="M699 160q-11-74 72-87 98-10 136 52 23 58-29 96-75 41-146-6-23-13-33-55Z"/>
    <path fill="${shell}" opacity=".64" d="M737 111q61-39 120 3l33 34-23-12-19-4 18 27-24-8 14 32-31-25-15 18-17-16-17 13-22-19-33 18Z"/>
    ${facets}
    <path class="silkEye" stroke="${light}" stroke-width="2.5" fill="#421648" d="M735 167q66-65 141-10-46 67-141 10Z"/>
    <ellipse class="silkPupil" cx="806" cy="160" rx="${32 + 5 * form}" ry="${19 + 2 * form}" fill="url(#silkEyeLight)" stroke="none"/>
    <path fill="#381843" stroke="none" d="M805 140l8 22-8 21-9-21Z"/>
    <circle fill="#fff8ff" stroke="none" cx="813" cy="151" r="4"/>
    <path fill="url(#silkArmor)" d="M620 150q40-37 88 0l38 54-30 40q-31 20-69 1-33-21-45-48Z"/>
    <path fill="${shell}" d="m615 180 27-30 29 17 26-22 15 18-12 33-40 15-35-13Z"/>
    ${legs(form, false)}
    <path fill="url(#silkArmor)" d="M603 190q24-15 51 4l14 22-11 19-20-1-14 17-31-11-14-18Z"/>
    <path fill="#dbc2e1" d="m584 222 12 26 10-13 3 19 15-13-2-14-19-14Z"/>
    <g fill="${light}" stroke="none"><ellipse cx="598" cy="214" rx="6" ry="3"/><ellipse cx="610" cy="209" rx="6" ry="4"/><ellipse cx="622" cy="207" rx="4" ry="3"/></g>
    <path fill="none" stroke="${light}" stroke-width="2" opacity="${form / 3}" d="m602 188 23 6 28-10 26 9 18-12m57 27 30 11 32-4 30-12"/>
  </g>`;
}

function mushrooms(form: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const x = [36, 67, 107, 162, 200, 393, 428, 475, 946, 977][i];
    const y = 305 + (i * 11) % 31, scale = .55 + (i * 3 % 7) / 10;
    return `<g transform="translate(${x} ${y}) scale(${scale})" class="silkMushroom">
      <ellipse cy="2" rx="47" ry="35" fill="url(#silkGlow)" opacity="${.6 + .13 * form}"/>
      <path d="M-6 16Q2 3-1-12h7q-2 17 7 29Z" fill="#e29ecb"/>
      <path d="M-25-6q8-20 26-20T26-6Q9 6-25-6Z" fill="${i % 2 ? '#9a65ce' : '#703da7'}" stroke="#d499f5" stroke-width="2"/>
      <path d="M-16-9q7-10 16-9m5 1 9 5" fill="none" stroke="#fff1fa" stroke-width="2.4" stroke-linecap="round"/>
    </g>`;
  }).join('');
}

function background(form: number, wave: number) {
  return `<defs>
    <linearGradient id="silkCave" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#171225"/><stop offset=".65" stop-color="#473254"/><stop offset="1" stop-color="#785675"/></linearGradient>
    <radialGradient id="silkGlow"><stop stop-color="#f1bafc" stop-opacity=".84"/><stop offset="1" stop-color="#aa68de" stop-opacity="0"/></radialGradient>
  </defs>
  <path fill="url(#silkCave)" d="M0 0H1000V350H0Z"/>
  <path fill="#332541" d="m0 28 103 28 83-5 110 64 59 99 25 53-53 83H0Zm1000-26-83 38-58-6-99 28-37 54-95-21-101 51-29 47 140-27 87 13 169 94 106 60Z"/>
  <path fill="#21182f" d="M0 0h1000v29l-78 23-36-10-48 39-25-52-44 12-22 54-34-50-92-29-29 64-34-37-61-19-46 25-27-31-66 34-65-11-128 48-36-39-60 18L0 79Z"/>
  <g fill="none" stroke="#d5a3ee" stroke-width="1.4" opacity="${.27 + form * .15}">
    <path d="m777 35 130 155-61-137-69-18 33 195 8-178-23 79 112 59-97 40-104-41 89-58-18-96m13 48 49-13 45 67-64 16-59-8 29-62m-42 84 65 24 69-14"/>
    <path d="M1000 36 872 90l127 16-91 17 92 83m-59-145 2 74m38-90 1 133"/>
  </g>
  <g class="silkMist" opacity="${.22 + form * .12}" fill="url(#silkGlow)">
    <ellipse cx="${328 + wave % 4 * 16}" cy="247" rx="328" ry="39"/>
    <ellipse cx="690" cy="270" rx="380" ry="31"/>
  </g>
  <path fill="#332740" d="M0 279q130-34 277-6 125 27 223 14 180-41 335 7l165 10v46H0Z"/>
  ${mushrooms(form)}
  <path fill="#241b34" d="m0 340 130-7 88 13 115-8 55 12 174-7 132 7H0Zm687 10 119-11 183-4 11 5v10Z"/>
  `;
}

export const silkStage: BossStage = { body, background, color: '#e1a4f4', mount: mountThreads };
