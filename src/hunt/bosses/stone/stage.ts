import type { BossStage } from '../../commissions';

const stone = ['#697d8d', '#7c9297', '#859ba2', '#a4b9ad'];
const moss = ['#62887c', '#81a48b', '#a2ba90', '#d1d59a'];

function shrine(x: number, y: number, scale: number) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" stroke="#352d40" stroke-width="2.6">
    <path d="M-42 38H42L47 44H-47Z" fill="#b9bf9c"/>
    <path d="M-30 12H30V37H-30Z" fill="#c7856b"/>
    <path d="M-22 13v22m13-22v22m18-22v22m13-22v22" stroke="#603b46"/>
    <path d="M-6 36V22H6v14Z" fill="#5b4b62"/>
    <path d="M-43 17Q-25 9-18-3L0-11 21-2Q29 11 43 17Q23 20 0 6-25 20-43 17Z" fill="#7f4748"/>
    <path d="M-39 16Q-21 10-16-3L0-10 19-1Q29 11 40 16M-31 15 0 1 32 15" fill="none" stroke="#f5c289" stroke-width="2"/>
    <path d="M0-10v-6m-5 4h10" stroke="#f6d49b"/>
  </g>`;
}

function body(form: number) {
  return `<g data-stone-form="${form}" stroke="#253a55" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="stoneHide" x2=".3" y2="1"><stop stop-color="#a4c3bb"/><stop offset=".45" stop-color="#627d7e"/><stop offset="1" stop-color="#435068"/></linearGradient>
      <linearGradient id="stoneRock" x2=".32" y2="1"><stop stop-color="${stone[form]}"/><stop offset=".54" stop-color="#4c6278"/><stop offset="1" stop-color="#333e62"/></linearGradient>
      <linearGradient id="stoneLake" x2="0" y2="1"><stop stop-color="#dbfff3"/><stop offset="1" stop-color="#6dcbd5" stop-opacity=".32"/></linearGradient>
    </defs>
    <ellipse cx="762" cy="303" rx="221" ry="27" fill="#484b70" opacity=".4" stroke="none"/>
    <g class="limb"><path d="M875 238 897 222Q939 230 968 204L958 237 917 259 879 261Z" fill="url(#stoneHide)"/><path d="M924 241l20-5 14-13" fill="none" stroke="#a2bca7" stroke-width="2"/></g>
    <g class="limb"><path d="M821 251 852 242 878 259 882 283 903 292 899 305 841 305 829 293Z" fill="url(#stoneHide)"/><path d="M849 293l5-13 9 12m12 0 5-11 9 12" fill="none" stroke="#c6d2b5"/></g>
    <path d="M620 223Q656 193 696 182L744 152 818 154 864 172 908 213 914 245 887 265 822 278 735 273 649 251Z" fill="url(#stoneRock)"/>
    <path d="M649 250 706 249 727 265 819 271 874 255 904 244 890 269 840 282 735 286 673 275Z" fill="#61756d"/>
    <path d="M660 222 691 193 711 204 706 245 681 248Z M710 204 747 174 772 193 766 237 712 248Z M770 196 791 165 829 169 848 209 824 251 766 237Z M848 208 874 188 906 214 903 243 860 251 824 251Z" fill="url(#stoneRock)"/>
    <path d="M658 221 691 193 711 204 748 174 771 194 794 165 830 169 848 208 874 188 904 215" fill="none" stroke="${moss[form]}" stroke-width="5"/>
    <g class="limb"><path d="M658 231Q637 214 615 218L588 226 567 222 542 235 532 256 545 269 579 271 606 254 643 252Z" fill="url(#stoneHide)"/><path d="M537 249l18-15 25 1 16 12-18 23-34-3Z" fill="#697f7c"/><path d="M535 256q17 3 36-1" stroke="#313d50" fill="none"/><path d="M565 239q8-11 20-4l-6 8Z" fill="#f1d991"/><circle cx="578" cy="237" r="2.5" fill="#353449" stroke="none"/><path d="M593 232l15-6 19 2m-10 31 15-5" stroke="#b9c3a4" fill="none"/></g>
    <g class="limb"><path d="M685 240 721 238 741 259 732 282 747 294 739 308 672 306 658 292 670 268Z" fill="url(#stoneHide)"/><path d="M675 293l8-10 5 12m8-2 8-11 7 14m7-3 8-8 10 11" fill="none" stroke="#c9d4b8"/></g>
    <path d="M657 213 684 156 711 154 735 ${102-form*12} 758 137 785 ${99-form*14} 807 138 831 ${128-form*11} 852 160 873 179 889 201 852 208 825 186 781 199 744 174 715 192 688 190Z" fill="url(#stoneRock)"/>
    <path d="M682 160 713 154 734 ${103-form*12} 725 145 751 156 759 138 785 ${100-form*14} 779 155 807 168 831 ${129-form*11} 824 164 851 177 874 178 886 198 847 188 818 183 783 193 746 172 715 189 691 185Z" fill="${moss[form]}" stroke="none" opacity=".89"/>
    <path d="M702 181q34-14 40-7l40 14m23-12 22-7 32 20" stroke="#c1cf97" stroke-width="2" fill="none"/>
    ${shrine(780, 136-form*12, .72+form*.08)}
    ${form >= 1 ? shrine(721, 159-form*6, .42+form*.035) : ''}
    ${form >= 2 ? shrine(837, 156-form*4, .48) : ''}
    <path d="M831 181Q849 183 854 194L848 213 846 247 839 262 835 243 841 207 835 196 825 190Z" fill="url(#stoneLake)" stroke="none"/>
    <path class="stoneBreak" visibility="hidden" d="M690 194 705 206 695 220 718 231 708 247M775 185 789 202 778 213 795 223 785 240 798 255M849 203 841 220 855 233 847 248" fill="none" stroke="#a7f0cb" stroke-width="3" stroke-linecap="round"/>
    ${form === 3 ? '<path d="M693 150l26-25m63-85 0-22m14 25 15-15m-44 15-16-15m66 103 24 5" opacity=".63" fill="none" stroke="#fff0b2" stroke-width="2.6"/>' : ''}
  </g>`;
}

function island(x: number, y: number, scale: number, variant: number) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" opacity="${.56+variant*.11}">
    <path d="M-93 2-68-21-39-20-17-40 9-20 47-24 83-4 70 18 52 49 24 61-3 81-25 63-53 51-72 23Z" fill="#555e81"/>
    <path d="M-93 2-68-21-39-20-17-40 9-20 47-24 83-4 43 2 23 17-18 14-52 7Z" fill="#899d99"/>
    <path d="M-73 15-38 34-48 38-22 59-47 50Z M46 4 40 26 14 46 24 56 54 40 73 14Z" fill="#6b7595"/>
    <path class="stoneFalls" d="M23 12Q30 29 23 45L21 97 15 119 7 105 10 54 13 32 13 15Z" fill="url(#distantFalls)"/>
  </g>`;
}

function background(form: number, wave: number) {
  return `<g>
    <defs>
      <linearGradient id="stoneSky" x2="0" y2="1"><stop stop-color="${['#334b75','#445983','#54658b','#756e8b'][form]}"/><stop offset="1" stop-color="#c2d8d0"/></linearGradient>
      <linearGradient id="distantFalls" x2="0" y2="1"><stop stop-color="#c6ffff"/><stop offset="1" stop-color="#a2e9e3" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="1000" height="350" fill="url(#stoneSky)"/>
    <circle cx="328" cy="85" r="${39+form*4}" fill="#ffe4a9" opacity=".79"/>
    <path d="M0 164l151-55 77 24 101-83 110 75 42-37 123 69 94-38 67 34 94-50 141 61v109H0Z" fill="#7e97a2" opacity=".56"/>
    ${island(128, 171, .82, 1)}${island(326, 118, .55, 0)}${island(927, 129, .78, 2)}
    <path d="M0 285l85-43 138 3 51-28 132 10 32-13 126 33 130-15 114 22 121-17 71 26v87H0Z" fill="#626981"/>
    <path d="M0 288l85-43 145 11 44-39 131 17 33-13 126 29 150-8 99 22 118-18 69 27-124 26-136-9-215 18-184-20-174 22Z" fill="#97a79a"/>
    <path class="stoneCloud" d="M-54 245Q86 201 218 222T468 233 694 207 1036 229V266Q828 241 607 259T252 258-54 281Z" fill="#d1e1e1" opacity=".49"/>
    <path class="stoneCloud stoneCloudLow" d="M-110 304Q119 267 283 298T536 314 779 287 1039 303V350H-110Z" fill="#dce7e1" opacity=".43"/>
    ${Array.from({length: 6+form}, (_, i) => `<path d="M${(44+i*148+wave*3)%970} ${97+(i*39)%145}l${4+i%3}-4 8 2 3 4-6 4-6-1z" fill="#718297" opacity=".7"/>`).join('')}
  </g>`;
}

export const stoneStage: BossStage = { body, background, color: '#b5dec4', viewBox: '508 0 478 329' };
