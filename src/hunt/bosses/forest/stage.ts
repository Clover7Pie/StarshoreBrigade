import type { BossStage } from '../../commissions';

function antlers(form: number) {
  const boughs = [
    'M611 150Q602 118 612 83L602 55Q590 42 578 37 M610 89Q632 63 630 41 M608 72Q581 72 565 54 M604 114Q573 101 558 78',
    'M632 145Q646 115 666 94L692 66Q713 52 720 30 M672 87Q676 69 669 54L672 42 M690 68Q719 75 740 55 M643 120Q673 121 695 106',
  ].join(' ');
  const branches = [
    'M588 57Q580 45 588 28 M619 70Q640 62 651 44 M575 96Q559 98 549 88 M657 111Q665 97 660 87 M704 58Q706 39 698 28 M714 70L737 72 752 62',
    'M583 39Q561 33 552 46 M630 55Q650 53 660 29 M558 82Q540 68 525 78 M670 63Q657 52 648 34 M718 43Q735 35 748 41 M695 105Q718 109 736 94',
    'M552 47Q531 39 522 55 M649 44Q672 27 684 28 M706 39Q705 24 714 15 M737 62Q754 52 769 59 M565 103Q553 121 538 119 M694 109Q711 129 736 124',
  ].slice(0, form).join(' ');
  const leaves = [
    [577, 36], [630, 41], [566, 55], [552, 81], [714, 35], [743, 54], [676, 48], [697, 103],
    [586, 28], [650, 43], [549, 89], [660, 86], [697, 29], [752, 63],
    [551, 45], [660, 29], [526, 77], [648, 33], [749, 40], [735, 95],
    [521, 55], [682, 29], [715, 19], [769, 59], [536, 119], [735, 124],
  ];
  return `<g>
    <path d="${boughs}" stroke="#222c28" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="${boughs}" stroke="url(#forestBark)" stroke-width="7.5" fill="none" stroke-linecap="round"/>
    ${form ? `<path d="${branches}" stroke="#314b38" stroke-width="4.4" fill="none" stroke-linecap="round"/>` : ''}
    ${form >= 2 ? '<path d="M593 68Q579 84 586 96L598 103Q589 119 598 139 M713 58Q704 75 712 90T697 115 M677 90Q662 92 650 115L647 137" stroke="#bcff87" stroke-width="2.5" fill="none" opacity=".9"/>' : ''}
    <g stroke="none">
      ${leaves.slice(0, 8 + 6 * form).map(([x, y], i) => {
        const size = 7 + i % 5 + form * 2;
        return `<path transform="translate(${x} ${y}) rotate(${i * 67 % 190 - 90})" fill="${['#78a952', '#9fca60', '#d1e683', '#448557'][i % 4]}" d="M0 0Q${size * .3} ${-size} ${size} ${-size * .8}Q${size + 1} ${-size * .2} 0 0Z"/>`;
      }).join('')}
    </g>
  </g>`;
}

function body(form: number) {
  const fur = ['#987858', '#997b5d', '#a58567', '#b7a67c'][form];
  const moss = ['#476c4c', '#567f51', '#61945b', '#77ac62'][form];
  return `<g data-forest-form="${form}" stroke="#242c2c" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="forestFur" x2=".13" y2="1"><stop stop-color="#d5b68e"/><stop offset=".43" stop-color="${fur}"/><stop offset="1" stop-color="#4f4440"/></linearGradient>
      <linearGradient id="forestBark" x2="1" y2=".92"><stop stop-color="#9a835f"/><stop offset=".4" stop-color="#7d7954"/><stop offset="1" stop-color="#b7bf75"/></linearGradient>
      <linearGradient id="forestCoat" x2=".08" y2="1"><stop stop-color="#95b869"/><stop offset=".45" stop-color="${moss}"/><stop offset="1" stop-color="#364f42"/></linearGradient>
      <radialGradient id="forestHalo"><stop stop-color="#d4f6a2" stop-opacity=".49"/><stop offset="1" stop-color="#b6e388" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="747" cy="314" rx="163" ry="15" fill="#101d23" stroke="none" opacity=".64"/>
    ${form === 3 ? '<ellipse cx="645" cy="93" rx="156" ry="110" fill="url(#forestHalo)" stroke="none"/><path d="M529 87Q516 78 539 63 553 39 574 51 580 23 611 35 629 14 661 29 682 5 710 30 731 24 745 46 774 42 789 65 814 73 805 91 797 113 768 107 746 123 716 110 684 129 662 113 637 125 615 111 587 117 575 102 551 112 529 87Z" fill="#436b48" opacity=".57" stroke="none"/>' : ''}
    <g class="limb">
      <path d="M779 229 827 228 821 259 806 276 807 299 819 306 822 315 794 318 786 303 786 286 782 266Z" fill="#695445"/>
      <path d="M790 302 807 298 817 307 821 315 795 318Z" fill="#303836"/>
    </g>
    <g class="limb">
      <path d="M697 218 729 227 718 257 707 270 698 304 711 307 712 317 684 317 678 306 683 277 681 258Z" fill="#755e4b"/>
      <path d="M684 304 698 303 710 307 712 317 683 317Z" fill="#343e39"/>
    </g>
    <path d="M850 201Q875 201 888 178L913 188Q906 207 893 219 874 225 850 217Z" fill="url(#forestFur)"/>
    <path d="M623 168Q653 204 677 193 707 173 758 175 814 168 856 192 871 205 863 232 845 260 803 260 758 268 721 247 687 259 660 243 640 215 621 201Z" fill="url(#forestFur)"/>
    <path d="M624 187Q648 213 671 216 704 214 721 227 752 249 801 240L851 238 830 254 801 259Q760 262 720 247 689 256 661 239 639 210Z" fill="#e5c596" opacity=".68" stroke="none"/>
    <path d="M647 190 666 193 678 186 685 192 700 181 710 187 729 176 741 182 755 174 766 178 796 174 813 183 826 180 840 191 855 193 861 207 842 212 827 204 816 214 792 205 777 218 752 205 739 211 721 199 705 207 690 201 678 210 666 208Z" fill="url(#forestCoat)"/>
    <path d="M679 234Q670 218 680 202L708 193Q725 204 718 228 713 240 702 254L693 270 682 307 690 313 688 322 658 321 656 313 663 303 665 267 656 248Z" fill="url(#forestFur)" class="limb"/>
    <path d="M663 304 680 303 688 312 689 322 658 321 656 313Z" fill="#343a36"/>
    <path d="M816 201Q846 193 858 207 878 225 855 252L828 272 831 302 845 307 845 317 814 321 809 308 811 287 803 271 798 254Q776 236 798 214Z" fill="url(#forestFur)" class="limb"/>
    <path d="M815 303 831 301 845 307 845 317 815 321 809 309Z" fill="#383f37"/>
    ${antlers(form)}
    <path d="M621 150Q597 119 575 131L568 142 581 157 612 171 630 167Z" fill="url(#forestFur)"/>
    <path d="M581 135 576 142 592 153 609 159 599 145Z" fill="#b28b76" stroke="none"/>
    <path d="M632 149Q652 121 682 126L698 138 689 149 653 167Z" fill="url(#forestFur)"/>
    <path d="M659 139Q677 129 689 137L675 147 648 157Z" fill="#bb8f7c" stroke="none"/>
    <path class="limb" d="M602 151 619 137 642 143 658 161 652 180 643 198 625 207 599 211 582 200 576 187 592 171Z" fill="url(#forestFur)"/>
    <path d="M618 146Q633 152 636 165L630 183 610 202 587 198 582 190 596 173Z" fill="#e0c295" stroke="none"/>
    <path d="M577 187Q587 187 595 195L592 204 583 202 576 195Z" fill="#353a36"/>
    <path d="M606 171 615 163 627 165 620 174 610 175Z" fill="#9eea91"/>
    <path d="M614 166 619 165 618 173 614 174Z" fill="#293c32" stroke="none"/>
    <path d="M593 154 609 140 624 144 619 154 609 152 599 163Z" fill="${moss}" stroke="none"/>
    <path d="M649 174 657 182 660 199 673 210 662 216 650 204 645 186Z" fill="#64754b" stroke="none"/>
    ${form >= 1 ? '<path d="M714 181Q717 193 701 202 692 208 698 217 706 222 693 229M764 181Q787 191 770 204T774 223 M831 194Q817 208 838 216T830 243" stroke="#98d482" stroke-width="2.7" fill="none"/><g fill="#c3ee92" stroke="none"><path d="M698 210Q679 204 686 197 694 197 698 210ZM772 207Q785 188 796 197 789 206 772 207ZM834 220Q846 210 854 218 850 225 834 220Z"/></g>' : ''}
    ${form >= 2 ? '<path d="M630 192Q648 200 645 213T665 232L672 251Q686 254 669 272 M742 205Q721 224 734 239T765 245 M806 224Q821 242 808 254T821 271" stroke="#c8ffac" stroke-width="3" fill="none" opacity=".8"/><g fill="#e7ffc3" stroke="none"><circle cx="647" cy="216" r="3"/><circle cx="674" cy="247" r="2.8"/><circle cx="736" cy="229" r="3.8"/><circle cx="815" cy="240" r="3"/><circle cx="805" cy="257" r="3.5"/></g>' : ''}
    ${form === 3 ? '<path d="M681 202 694 199 702 208 694 222 683 220Z M738 189 749 182 757 191 753 202 741 205Z M826 199 838 206 834 220 824 216Z" fill="#d4f5a2" stroke="#4e8050"/><path d="M664 285Q658 278 654 280 650 287 663 291 M822 283Q832 274 837 280 836 287 824 292" fill="#adf18e"/>' : ''}
  </g>`;
}

function background(form: number, wave: number) {
  const leaves = Array.from({ length: 16 + 4 * form }, (_, i) => {
    const x = 10 + (141 * i + wave * 23) % 980, y = 14 + (43 * i) % 272;
    return `<path fill="${['#e4d580', '#98b86a', '#5c9a68'][i % 3]}" transform="translate(${x} ${y}) rotate(${67 * i % 160})" d="M0 0Q2 -7 10 -8 9 0 0 0Z" opacity="${.34 + .12 * (i % 3)}"/>`;
  }).join('');
  const lights = Array.from({ length: 22 + form * 7 }, (_, i) =>
    `<circle cx="${31 + (77 * i + wave * 31) % 948}" cy="${68 + 53 * i % 235}" r="${1 + i % 5 * .5}"/>`).join('');
  return `<g>
    <defs>
      <linearGradient id="forestMist" x2="0" y2="1"><stop stop-color="#163b3e"/><stop offset=".67" stop-color="#658674"/><stop offset="1" stop-color="#bdc38d"/></linearGradient>
      <linearGradient id="forestGround" x2="0" y2="1"><stop stop-color="#53745a"/><stop offset="1" stop-color="#203d38"/></linearGradient>
      <linearGradient id="forestLight" x2=".2" y2="1"><stop stop-color="#fff4b1" stop-opacity=".75"/><stop offset="1" stop-color="#eff3aa" stop-opacity="0"/></linearGradient>
      <path id="forestTrunk" d="M0 310 15 244 23 146 17 86 3 49 13 34 30 92 36 23 48 20 44 108 69 80 78 82 49 126 45 216 56 286 78 313Z"/>
    </defs>
    <path fill="url(#forestMist)" d="M0 0H1000V350H0Z"/>
    <path d="M0 219Q112 168 208 205 328 143 421 181 527 142 651 181 763 136 868 162 944 128 1000 165V350H0Z" fill="#657e64" opacity=".68"/>
    <g fill="#526c5d" opacity=".59">
      <use href="#forestTrunk" transform="translate(123 -37) scale(.65 1)"/><use href="#forestTrunk" transform="translate(235 -42) scale(.88 1)"/><use href="#forestTrunk" transform="translate(369 -59) scale(.81 1)"/><use href="#forestTrunk" transform="translate(535 -74) scale(.9 1.15)"/><use href="#forestTrunk" transform="translate(743 -53) scale(.94 1.03)"/><use href="#forestTrunk" transform="translate(895 -44) scale(1.2 1.03)"/>
    </g>
    <path d="M0 46Q72 -9 158 35 183 -2 271 13 306 -9 360 21 419 -12 457 20 541 -9 589 20 698 -17 744 17 798 6 818 31 898 4 943 36 975 8 1000 13V0H0Z" fill="#273e3b"/>
    <path d="M0 53Q58 31 118 51 155 39 218 46 270 53 311 35 338 20 396 34 450 9 491 33 551 36 585 18 639 43 685 27 734 19 792 43 849 44 879 39 958 38 1000 25V0H0Z" fill="#173837" opacity=".87"/>
    <g fill="url(#forestLight)" opacity="${.45 + .15 * form}"><path d="M246 16 279 20 516 320 367 332Z"/><path d="M508 40 545 30 775 299 678 322Z"/><path d="M601 3 673 2 950 298 812 314Z"/></g>
    <path d="M0 257 94 242 170 253 201 229 315 245 402 218 479 243 571 231 643 247 755 237 833 247 915 221 1000 228V350H0Z" fill="url(#forestGround)"/>
    <path d="M0 265 147 256 198 269 246 259 347 273 416 251 497 265 555 255 646 268 729 258 830 269 1000 245" fill="none" stroke="#8eaa71" opacity=".58" stroke-width="3"/>
    <path d="M0 237 48 207 65 136 51 73 13 40 19 17 27 0 58 23 78 91 101 62 107 74 91 122 86 195 116 250 162 271 106 261 85 257 48 272 0 280Z" fill="#2c4038"/>
    <path d="M1000 0 975 17 957 96 921 60 906 50 905 64 936 111 944 177 934 244 884 264 957 257 1000 271Z" fill="#30433a"/>
    <path d="M68 33 81 109 72 189 89 236 80 245 58 232 55 187 69 147Z M966 96 957 171 970 223 955 243 986 232 980 156Z" fill="#4e5e48" opacity=".78"/>
    <path d="M0 298 103 286 181 300 235 289 343 309 420 294 500 305 574 296 616 311 741 297 835 313 904 298 1000 307V350H0Z" fill="#223b35"/>
    <path d="M28 339 32 311 45 337 56 306 63 339 M297 324 305 301 314 323 332 305 327 326 M910 331 917 302 928 324 948 307 939 333" fill="#5b8052"/>
    <g class="icefall">${leaves}</g><g class="starlight" fill="#effc9d" opacity=".67">${lights}</g>
  </g>`;
}

export const forestStage: BossStage = { body, background, color: '#b8e38a', viewBox: '507 6 425 324' };
