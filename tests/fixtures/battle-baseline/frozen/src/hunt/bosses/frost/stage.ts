import type { BossStage } from '../../commissions';

const tones = ['#c7f5ff', '#94e1ff', '#c9bbff', '#f5faff'];
const shadows = ['#6384ad', '#538db7', '#7777b5', '#a3bdf5'];
const tailShapes = [
  { tip: [83, 54], edge: 'M252 224C214 186 183 105 83 54Q115 111 159 168T252 224Z', vein: 'M97 67Q174 120 221 192' },
  { tip: [150, 21], edge: 'M253 219C214 166 207 77 150 21C154 91 163 158 253 219Z', vein: 'M156 40Q173 111 224 185' },
  { tip: [219, 17], edge: 'M258 219C222 164 244 82 219 17C197 82 185 157 258 219Z', vein: 'M217 38Q206 128 242 184' },
  { tip: [285, 21], edge: 'M270 222C255 176 292 84 285 21C252 61 215 153 270 222Z', vein: 'M281 45Q252 110 257 180' },
  { tip: [347, 36], edge: 'M276 224C270 157 329 94 347 36C300 64 250 129 276 224Z', vein: 'M336 57Q283 123 280 182' },
  { tip: [405, 66], edge: 'M281 222C310 188 380 128 405 66C342 100 281 138 281 222Z', vein: 'M388 85Q342 127 301 182' },
  { tip: [454, 112], edge: 'M282 232C352 217 412 171 454 112C376 133 317 158 282 232Z', vein: 'M434 129Q370 166 315 208' },
  { tip: [468, 181], edge: 'M282 237C365 269 442 244 468 181C400 220 341 207 282 237Z', vein: 'M448 199Q391 243 330 232' },
  { tip: [431, 270], edge: 'M271 238C329 292 390 304 431 270C369 271 338 230 271 238Z', vein: 'M412 274Q357 275 310 249' },
] as const;

function body(form: number) {
  const tone = tones[form];
  const tails = tailShapes.map(({ tip: [x, y], edge, vein }, i) => `
    <g class="limb frostTail" style="--tail-delay:${i * -.23}s">
      <path d="${edge}" fill="url(#frostTail)" opacity="${.68 + (i % 3) * .11}"/>
      <path d="${vein}" fill="none" stroke="#effcff" stroke-width="1.55" opacity=".78"/>
      ${form >= 2 ? `<path d="M${x} ${y}l-5 16 9-5Z" fill="#f7ffff" stroke-width=".7"/>` : ''}
    </g>`).join('');
  const mirrors = [[115, 77, .62], [370, 68, .72], [325, 40, .84], [416, 166, 1.06]]
    .slice(0, form + 1).map(([x, y, scale], i) => `
    <g transform="translate(${x} ${y}) scale(${scale})">
      <g class="frostMirror" style="--mirror-delay:${i * -.53}s">
        <path d="M0-32 21-14 19 14 0 31-19 14-21-14Z" fill="url(#frostMirror)" stroke="#defcff" stroke-width="2"/>
        <path d="M0-26 15-12 14 12 0 25-15 12-15-12Z" fill="none" stroke="#baf2ff" opacity=".7"/>
        <path d="M-13 13 12-17M-6 19 15-8" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>
        <path d="M-25 0h-5M25 0h5M0-38v-7M0 38v7" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>
      </g>
    </g>`).join('');
  return `
  <defs>
    <linearGradient id="frostTail" x2=".78" y2="1"><stop stop-color="#e3faff"/><stop offset=".58" stop-color="${tone}" stop-opacity=".7"/><stop offset="1" stop-color="#3772a5" stop-opacity=".28"/></linearGradient>
    <linearGradient id="frostFur" x1="0" x2=".34" y1="0" y2="1"><stop stop-color="#faffff"/><stop offset=".55" stop-color="#d3edf5"/><stop offset="1" stop-color="${shadows[form]}"/></linearGradient>
    <linearGradient id="frostMirror" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f2ffff" stop-opacity=".88"/><stop offset=".55" stop-color="#5ab4dd" stop-opacity=".24"/><stop offset="1" stop-color="#254875" stop-opacity=".72"/></linearGradient>
  </defs>
  <g transform="translate(514 0)" color="${tone}" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="208" cy="313" rx="172" ry="22" fill="#132a52" opacity=".53"/>
    ${form >= 1 ? `<g fill="none" stroke="currentColor" transform="translate(243 163)">
      <circle r="${100 + 16 * form}" opacity=".55" stroke-width="2" stroke-dasharray="34 22"/>
      ${form >= 2 ? '<circle r="112" opacity=".65" stroke-dasharray="3 10" stroke-width="2"/>' : ''}
      ${form === 3 ? '<path d="M0-122 19-42 104-61 41 0 104 61 19 42 0 122-19 42-104 61-41 0-104-61-19-42Z" stroke-width="2" opacity=".48"/>' : ''}
    </g>` : ''}
    <g fill="none" stroke="#88cff3" stroke-width="1.6">${tails}</g>
    <g stroke="#325482" stroke-width="2.7">
      <path d="M241 246c20 7 41 32 55 37l21 4 4 12-50 2-32-20-22-25Z" fill="#819fc1"/>
      <path d="M133 238 128 271 101 297 96 307 136 305 157 277 169 245Z" fill="#819fc1"/>
      <path d="M103 202c40-28 84-1 123-9 25-8 43-9 59 3 20 15 26 39 9 51-26 16-58 17-96 4l-31 5-24 34-6 21-36 2 8-15 16-15 9-34-25-12Z" fill="url(#frostFur)"/>
      <path d="M233 230c10-22 48-27 61-12 9 11 7 23-6 34l-19 14 28 21 30 4 6 13-49 2-53-37Z" fill="url(#frostFur)"/>
      <path d="M114 309l12-3m-8 6 12-3m174-9 14-2m-7 6 14-2" fill="none" stroke="#58729e" stroke-width="1.5"/>
      <path d="M144 190c34-5 66 5 91 0 22-4 42-3 54 10l-29 1-6 11-36-5-32 13-29-8Z" fill="${tone}" stroke="none" opacity=".8"/>
      <g>
        <path d="M149 199 154 111Q132 122 112 157 100 126 79 117L78 178 59 192 37 201 48 218 74 226 98 216 103 239 122 228 132 250 143 229 166 235 155 217 169 205Z" fill="url(#frostFur)"/>
        <path d="M112 163q8-26 34-45l-7 49Zm-20 9-11-48 22 33Z" fill="#b4b5df" stroke="#5b6a9e" stroke-width="1"/>
        <path d="M37 201 53 199l-2 11-11 2Z" fill="#283a5b"/>
        <path d="M57 217q20 4 30-5" fill="none" stroke-width="1.6"/>
        <path d="m70 182 18-6 23 2-23 11Z" fill="#29486b" stroke="none"/>
        <path d="m83 182 13-2-8 5Z" fill="${form >= 2 ? '#c6ecff' : '#4fdfea'}" stroke="none"/>
        <path d="m86 170 12-11 10 15-8-3-6 3Z" fill="${tone}" stroke="none"/>
        <path d="M117 200 129 186 120 216 112 208 104 214Z" fill="#6fa8c5" stroke="none"/>
        ${form >= 1 ? '<path d="m106 162 10-13 5 15-8 11Z" fill="#ddf8ff" stroke="#669aca" stroke-width="1.5"/>' : ''}
        ${form >= 2 ? '<path d="m122 160 21-27-14 39m-36-13-13-23 4 24" fill="none" stroke="#f0faff" stroke-width="3"/>' : ''}
        ${form === 3 ? '<path d="m105 158 10-24 10 27-11 20Z" fill="#fbffff" stroke="#90c3f0" stroke-width="1.5"/><path d="m110 161 5-12 5 12-5 8Z" fill="#7f9ee1" stroke="none"/>' : ''}
      </g>
      <path d="m196 213 10 13 20-13-8 19-23 3-19-8Z" fill="#8ebfda" stroke="none"/>
      ${form >= 2 ? '<path d="M211 205l24-32 4 24 19-24-4 29Z" fill="#d8f4ff" stroke="#88cfea" stroke-width="1.5"/><path d="m282 231 10-18-1 19 14-7-7 17Z" fill="#dbf8ff" stroke="#6da8d5" stroke-width="1.5"/>' : ''}
    </g>
    ${mirrors}
  </g>`;
}

function background(form: number, wave: number) {
  const snow = Array.from({ length: 27 + form * 9 }, (_, i) => {
    const x = (37 + i * 113 + wave * 29) % 1000, y = 16 + (i * 79) % 298;
    return `<circle cx="${x}" cy="${y}" r="${.75 + (i % 4) * .39}" opacity="${.35 + (i % 3) * .22}"/>`;
  }).join('');
  const crystals = [[15, 332, 1.27], [140, 283, .62], [485, 325, .69], [866, 309, .74], [968, 329, 1.45]]
    .map(([x, y, s]) => `<use href="#frostCrystal" transform="translate(${x} ${y}) scale(${s})"/>`).join('');
  return `
  <defs>
    <linearGradient id="frostSky" x2="0" y2="1"><stop stop-color="#111a42"/><stop offset=".53" stop-color="#243e75"/><stop offset="1" stop-color="#77aabb"/></linearGradient>
    <linearGradient id="frostSnow" x2="0" y2="1"><stop stop-color="#adcbdc"/><stop offset="1" stop-color="#34446a"/></linearGradient>
    <linearGradient id="frostAurora" x2=".8" y2="1"><stop stop-color="#8790fa" stop-opacity=".1"/><stop offset=".5" stop-color="${form >= 2 ? '#b199f5' : '#66eccb'}" stop-opacity=".7"/><stop offset=".86" stop-color="#bafafa" stop-opacity=".55"/><stop offset="1" stop-color="#91dfff" stop-opacity="0"/></linearGradient>
    <g id="frostCrystal" stroke="#83c8e4" stroke-linejoin="round">
      <path d="m0 0-19-44 8-21 15 20 8 19 12-38 10-4 3 16L23 0Z" fill="#558fbc"/>
      <path d="m-11-65 3 21L6-4l-7-29 5-12ZM34-68l-10 4-12 38L12-9l13-26Z" fill="#d5faff"/>
      <path d="m20 1 22-20 13-2-6 14-13 11Z" fill="#7bb8d3"/>
    </g>
  </defs>
  <path fill="url(#frostSky)" d="M0 0h1000v350H0Z"/>
  <g class="frostRibbon" fill="url(#frostAurora)">
    <path d="M-22 55C118 125 209 67 350 26S656 0 735 45 918 61 1030 2L1030 40C874 132 776 111 692 77S485 57 347 93 131 163-22 100Z"/>
    <path d="M-11 40C116 37 198 119 377 78S626 8 748 36 915 119 1023 60l-5 20C911 149 843 92 733 65S530 85 389 116 115 68-11 65Z" opacity="${form < 2 ? '.48' : '.85'}"/>
  </g>
  <path fill="#496380" d="M0 207 111 128 193 159 268 116 365 175 459 145 565 207 642 153 712 121 821 178 917 99 1000 144V288H0Z"/>
  <path fill="#7694aa" d="M0 193 90 145 111 128 158 147 140 153 185 168 232 149 268 116 342 161 298 151 278 170 255 150 215 182 179 192 110 160 28 197ZM669 144l43-23 62 29-53-4-16 14-18-12Zm204-3 44-42 53 28-43-8-17 24-14-13Z"/>
  <path fill="#273b62" d="M0 150 68 194 131 201 220 245 341 238 435 262 550 247 633 254 720 209 802 218 910 173 1000 164V350H0Z"/>
  <path fill="url(#frostSnow)" d="M0 239q113-26 198 29t223 0q101-46 218-26t361-51v159H0Z"/>
  <path fill="#ccecf9" opacity=".78" d="M0 250q108-28 194 22 72 39 180 14-77 38-172 6L108 254 0 274Zm492 9q79-30 166-12 135 23 342-52v20q-197 76-348 42-72-15-160 2Z"/>
  <path d="m62 307 146-4m111 14 98-3m21-25 101 1m37 19 169-7m-12-12 70-1m-256 46 66-8 110 6 97-7" stroke="#abdbed" stroke-width="2" fill="none" opacity=".7"/>
  <g>${crystals}</g>
  <g class="icefall" fill="#f0fbff">${snow}</g>
  <g class="frostFlurry" fill="#cff7ff" opacity="0">
    <path d="M936 90 742 144 566 238 730 178 947 114ZM890 112l-99 15-189 112 225-95Z"/>
    <path d="M725 167 700 195 753 182 768 153ZM675 198 658 235 699 210 707 182ZM565 242 548 277 598 243 609 217Z"/>
    ${form >= 2 ? '<path d="M890 121 816 42 871 141 921 178ZM744 182 641 64 681 149 755 228ZM684 197 546 145 619 224 689 239Z" fill="#e2daff"/>' : ''}
  </g>`;
}

export const frostStage: BossStage = {
  color: '#b9eeff', viewBox: '535 9 464 325', body, background,
};
