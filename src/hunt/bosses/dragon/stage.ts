import type { BossStage } from '../../commissions';
import { coast } from '../coast';

function body(form: number) {
  const tone = ['#96f1ec', '#77eaff', '#e6a1ff', '#ffbf70'][form];
  const wing = form === 3 ? '#ab525a' : form === 2 ? '#8961bb' : 'url(#wing)';
  return `
  <defs>
    <linearGradient id="wing" x2=".4" y2="1"><stop stop-color="#bce5fa"/><stop offset=".43" stop-color="#61a4d6"/><stop offset="1" stop-color="#284871"/></linearGradient>
  </defs>
  <g style="--form:${tone};color:${tone}">
  ${form >= 1 ? `
   <g id="dragonHalo" fill="none">
    <circle cx="747" cy="198" r="121" stroke="currentColor" stroke-width="2" stroke-dasharray="44 13 5 13"/>
    <circle cx="747" cy="198" r="134" stroke="currentColor" stroke-width="2" stroke-dasharray="2 7"/>
    ${form >= 2 ? `
    <g class="highForm" stroke="currentColor" stroke-width="3">
      <path d="M589 198 L737 188 747 43 757 188 905 198 757 208 747 353 737 208Z"/>
      <circle cx="747" cy="198" r="110" stroke-width="6" opacity=".45"/>
    </g>` : ''}
    ${form === 3 ? `
    <g class="lastForm">
     <circle cx="747" cy="198" r="100" fill="#31122e" stroke="#fff3c1" stroke-width="4"/>
     <path d="M748 62L772 110 864 92 842 157 899 193 840 222 853 297 783 280 748 339 710 282 635 298 651 234 594 198 649 163 629 99 715 115Z" stroke="#ff995f" stroke-width="2"/>
    </g>` : ''}
   </g>` : ''}
  <g class="dragon" stroke="#163259" stroke-linejoin="round" stroke-width="2">
    <path fill="#163259" d="M805 292 590 301 536 335 679 344Z"/>
    <g id="wingL">${form >= 2 ? '<path fill="var(--form)" d="M698 165 575 94 620 138 589 129 665 194Z"/>' : ''}
      <path fill="${wing}" d="M780 211 700 79 572 24 631 87 618 85 663 130 640 121 694 182 730 233Z"/>
      <path fill="${form === 3 ? '#ffe3ac' : '#e5f9ff'}" d="M746 196 695 88 577 27 695 66 744 124 731 120 767 168Z"/>
    </g>
    <g id="wingR">
      <path fill="${wing}" d="M736 229 802 112 975 66 905 119 946 113 882 154 917 147 855 187 865 198 798 248Z"/>
      <path fill="${form === 3 ? '#ffe3ac' : '#e5f9ff'}" d="M763 197 798 103 977 64 813 118 801 145 887 106 811 158 794 201Z"/>
    </g>
    ${form >= 1 ? `<g stroke-width="2" stroke="#f2ffff" fill="var(--form)"><path d="M845 184 909 141 894 168 962 154 897 187 916 183 844 211Z"/>${form >= 2 ? '<path d="M866 198 932 192 910 209 965 211 883 230Z"/>' : ''}</g>` : ''}
    <path fill="#89badb" d="M705 255Q800 146 872 219T983 189Q975 289 852 250L810 267 853 291 770 293 749 263Z"/>
    <path fill="#e2f8ff" d="M716 246Q774 113 877 208T986 178Q990 299 866 233L828 222 845 254 811 246 771 267 754 297 697 300 721 278Z"/>
    <path fill="#709bc7" stroke="none" d="M715 244 766 199 843 213 793 219 819 244 767 246 741 291 702 298 721 278Z"/>
    <path fill="#c0e5f6" d="M619 169Q740 83 785 197L817 221 777 218 802 240 764 235 747 267 726 264 692 302 629 304 651 283 670 281 686 243 710 222 677 172Z"/>
    <path fill="#6997c8" stroke="none" d="M645 163 706 147 761 193 730 177 753 210 717 205 748 224 691 259 677 289 640 303 651 283 670 281 686 243 710 222 677 172Z"/>
    <g id="head">
    <path fill="#f7ffff" d="M656 159 724 125 710 145 760 139 713 169 739 172 682 198 711 197 670 218 629 191Z"/>
    <path fill="#f5cb76" d="M604 156 608 113 620 145 642 86 640 142 695 88 669 141 623 172Z"/>
     ${form >= 1 ? `<g fill="var(--form)"><path d="M617 143 615 101 626 119 651 63 645 119 704 74 671 134Z"/>${form >= 2 ? '<path fill="#fff2ac" d="M642 92 648 76 654 92 648 107Z"/>' : ''}${form >= 3 ? '<path fill="#ff683b" d="M650 46 660 66 649 83 640 66Z"/>' : ''}</g>` : ''}
     <g id="jaw">
      <path fill="#8bb9df" d="M557 207 598 204 632 189 619 205 604 223 569 220Z"/>
      <path fill="#152648" d="M559 206 598 204 629 192 606 210 569 212Z"/>
      <path fill="#e6ffff" stroke="none" d="M571 212 575 203 580 212 597 210 601 204 603 210Z"/>
     </g>
     <path fill="#fbffff" d="M556 208 558 192 582 182 604 148 681 134 654 165 689 155 648 193 621 196 602 203Z"/>
     <path fill="#89bddf" stroke="none" d="M559 206 609 198 672 164 648 192 621 196 602 203ZM579 190 610 151 649 146 612 165Z"/>
     <path stroke-width="1.5" fill="#f9feff" d="M565 207 576 205 571 216ZM590 203 597 202 593 211Z"/>
     <path fill="#092d51" d="M596 176l36-13-20 18Z"/>
     <path id="eye" stroke="#41faff" stroke-width="4" d="m605 176 11-4"/>
     <path fill="#fff5bf" d="m606 153 6 14 9-19 0-16Z"/>
    </g>
    <path fill="#fff5bf" d="M635 302l14-13-4 13ZM656 301l12-12-2 12ZM699 300l17-14-4 13Z"/>
  </g>
  </g>`;
}

function mooncliff(form: number) {
  const ice = Array.from({ length: 13 + form * 9 }, (_, i) => {
    const x = 5 + i * 89 % 997, y = (i * 77 + 33) % 320;
    const turn = 17 + (i * 7 % 37), size = .26 + (i % 4) * .1;
    return `<use href="#iceShard" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"/>`;
  }).join('');
  return `${coast}
    <path fill="#ceeffd" d="M0 255 126 276 213 298 125 285 143 292ZM584 319 605 299 850 251 723 286 750 276ZM911 243 1000 234 966 246Z"/>
    <g class="starlight">
      <use href="#gemStar" transform="translate(131 92)"/>
      <use href="#gemStar" transform="translate(523 78) scale(.64)"/>
      <use href="#gemStar" transform="translate(964 142) scale(.8)"/>
      <path stroke="#a9eff5" d="M81 107 131 92 158 165 201 158" fill="none" opacity=".5"/>
    </g>
    <g class="icefall" opacity=".8">${ice}</g>`;
}

export const dragonStage: BossStage = {
  color: '#aceaff', viewBox: '525 9 477 346', body,
  background: mooncliff,
};
