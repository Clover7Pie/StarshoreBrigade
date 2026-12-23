// 兩處海岸共用星空與海面，潮沫和星霜由棲息地分別繪製。
export const coast = `
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#0b1e42"/><stop offset=".49" stop-color="#235481"/>
      <stop offset=".83" stop-color="#649cb2"/><stop offset="1" stop-color="#efcda4"/>
    </linearGradient>
    <linearGradient id="sea" x2="0" y2="1">
      <stop stop-color="#418fac"/><stop offset=".45" stop-color="#145675"/><stop offset="1" stop-color="#0c2039"/>
    </linearGradient>
    <radialGradient id="halo"><stop stop-color="#b3faff"/><stop offset="1" stop-color="#48ddff" stop-opacity="0"/></radialGradient>
    <pattern id="stars" width="168" height="91" patternUnits="userSpaceOnUse" fill="#eafcfe">
      <circle cx="14" cy="65" r=".9"/><circle cx="109" cy="25" r="1.2"/><circle cx="136" cy="62" r=".7"/>
      <path d="m57 32 1 5 4 1-4 1-1 5-1-5-4-1 4-1Z"/>
    </pattern>
  </defs>
  <path fill="url(#sky)" d="M0 0H1000V235H0Z"/>
  <path fill="url(#stars)" opacity=".72" d="M0 0H1000V214H0Z"/>
  <g class="moon">
  <circle fill="url(#halo)" opacity=".56" cx="463" cy="130" r="143"/>
  <circle fill="#fff5cb" cx="463" cy="130" r="45"/>
  <circle stroke="#fdf1c4" opacity=".48" fill="none" cx="463" cy="130" r="52"/>
  </g>
  <path fill="#e1eeff" opacity=".38" d="M72 158 265 130 354 142 411 141 351 151ZM343 167 458 151 500 151 611 121 523 162ZM442 177 621 164 552 180Z"/>
  <path fill="#4e7f9a" d="M0 143 162 175 247 162 313 206 389 189 450 226 489 217 532 220 628 169 728 191 856 115 1000 117V238H0Z"/>
  <path fill="#224969" d="M0 105 60 148 123 137 241 192 324 216 367 210 424 232H0ZM512 232 561 212 602 218 673 175 714 183 914 143 1000 64V233Z"/>
  <path fill="url(#sea)" d="M0 232H1000V350H0Z"/>
  <path fill="#ffedc9" opacity=".75" d="M406 233H523L444 239 509 243 424 245 490 250 453 253 517 257H393L471 251 412 248 463 242 418 238 471 236ZM426 264H497L468 268H410ZM449 276H531L438 279ZM378 289H488L447 294ZM428 310H514L474 313Z"/>
  <path stroke="#9edeeb" opacity=".68" d="M208 248h166m21-5h32m70-5h166m-98 13h55m-288 25h57m96-7h109m-315 22h69m200 0h57m-243 13h57m98 9h60m70-34h75"/>
  <path fill="#112c49" d="M0 186 108 202 176 259 231 277 0 296ZM1000 132 887 171 829 212 750 258 1000 296Z"/>
  <path fill="#09192c" d="M0 255 125 278 204 299 308 298 377 313 388 331 459 350H0ZM1000 234 847 251 757 282 603 299 583 321 505 350H1000Z"/>
  <path fill="#245473" d="M0 255 126 276 213 298 302 295 377 313 306 310 252 320 190 308 105 297ZM585 318 605 298 798 272 850 251 1000 234 864 265 839 291 673 306 603 303Z"/>
  <rect id="nightfall" width="1000" height="350" fill="#31093c"/>`;
