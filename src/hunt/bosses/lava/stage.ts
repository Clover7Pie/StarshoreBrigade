import type { BossStage } from '../../commissions';

function crystals(form: number) {
  const facets = [
    [718, 151, 29, 56], [748, 137, 39, 87], [783, 142, 43, 100],
    [819, 153, 39, 84], [854, 176, 34, 62], [881, 201, 23, 39],
  ];
  return facets.map(([x, y, w, h], index) => {
    const height = h + form * (index < 4 ? 7 : 4);
    const peak = x + Math.round(w * .52);
    return `<g>
      <path d="M${x} ${y} ${peak} ${y - height} ${x + w} ${y - height + 24} ${x + w - 4} ${y + 17}Z" fill="url(#lavaCrystal)"/>
      <path d="M${peak} ${y - height} ${peak + 4} ${y - 11} ${x + w - 4} ${y + 17} ${x + w} ${y - height + 24}Z" fill="#ae3e46" opacity="${form === 0 ? '.54' : '.34'}"/>
      <path d="M${peak} ${y - height + 7} ${peak - 6} ${y - 21} ${peak + 5} ${y - height + 17}Z" fill="#fff0af" opacity="${.2 + form * .22}" stroke="none"/>
      </g>`;
  }).join('');
}

function body(form: number) {
  const rock = ['#514552', '#5a4853', '#62404a', '#e45729'][form];
  const light = ['#8a6a73', '#a26864', '#ec8254', '#ffba65'][form];
  const core = ['#6d494f', '#d52f35', '#f66833', '#ff9c43'][form];
  const plate = form === 3 ? '#5c3035' : '#39323c';
  return `<g data-lava-form="${form}" stroke="#2b1824" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="lavaHide" x2=".14" y2="1"><stop stop-color="${light}"/><stop offset=".3" stop-color="${rock}"/><stop offset="1" stop-color="#241d29"/></linearGradient>
      <linearGradient id="lavaCrystal" x2=".2" y2="1"><stop stop-color="${['#a8696c', '#ff8c57', '#ffe992', '#fff7c5'][form]}"/><stop offset=".4" stop-color="${core}"/><stop offset="1" stop-color="#472534"/></linearGradient>
      <linearGradient id="lavaBelly" x2=".16" y2="1"><stop stop-color="${core}"/><stop offset="1" stop-color="#5d343c"/></linearGradient>
      <radialGradient id="lavaSpineGlow"><stop stop-color="#ff9c53" stop-opacity=".85"/><stop offset="1" stop-color="#ff492c" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="753" cy="306" rx="218" ry="20" fill="#170f1b" stroke="none" opacity=".71"/>
    <ellipse cx="792" cy="147" rx="${117 + form * 12}" ry="${57 + form * 14}" fill="url(#lavaSpineGlow)" stroke="none" opacity="${form * .27}"/>
    ${form === 3 ? '<path d="M682 167Q659 132 704 92L691 126Q727 117 733 69Q741 90 748 109Q788 85 807 30Q808 75 842 92L867 51Q864 95 904 135L899 114Q934 141 918 187Z" fill="#fe6b38" opacity=".59" stroke="none"/><path d="M741 131Q773 114 794 79L799 111Q820 101 831 84L854 130 818 144Z" fill="#ffc563" opacity=".7" stroke="none"/>' : ''}
    <path class="limb" d="M844 196Q926 233 955 185 970 157 956 119 986 143 984 183 983 222 954 251 920 283 847 245Z" fill="url(#lavaHide)"/>
    <path d="M890 237 920 237Q952 223 966 201L953 198Q933 218 899 222Z" fill="${core}" stroke="none"/>
    <path class="limb" d="M725 202Q707 208 690 235L662 263 641 267 631 283 663 290 690 280 723 260 748 234Z" fill="#45343d"/>
    <path class="limb" d="M850 214Q886 212 906 243L924 266 916 282 880 281 862 268 842 247Z" fill="#392c36"/>
    <g>${crystals(form)}</g>
    <path d="M600 175Q645 180 688 156 754 118 823 141Q870 153 898 197L898 223Q881 249 841 252L780 244Q729 244 673 245 628 244 601 225L580 217Z" fill="url(#lavaHide)"/>
    <path d="M593 216Q625 234 684 228 733 215 777 226L861 239 840 252 783 244Q736 246 681 248L615 243Z" fill="url(#lavaBelly)"/>
    <path d="M622 230 640 241M651 232 669 245M684 229 700 245M717 226 730 244M748 226 761 244" fill="none" stroke="#572a36" opacity=".69"/>
    <g fill="${plate}">
      <path d="M642 178 677 161 699 172 683 191 651 197Z"/>
      <path d="M686 160 734 143 754 151 736 177 709 184Z"/>
      <path d="M746 143 791 139 814 151 788 172 752 169Z"/>
      <path d="M801 154 835 149 859 164 842 188 811 181Z"/>
      <path d="M853 175 876 179 893 201 874 220 849 211Z"/>
      <path d="M677 197 714 184 736 197 718 218 690 223Z"/>
      <path d="M735 190 774 175 798 189 780 215 745 218Z"/>
      <path d="M798 193 834 183 854 201 842 222 810 228Z"/>
    </g>
    <path d="M662 173 678 168 688 174 M710 157 732 150 745 154 M760 148 789 145 799 151 M820 156 832 154 849 164 M754 192 774 183 788 188 M815 195 831 190 844 201" stroke="${light}" stroke-width="2.7" opacity=".8" fill="none"/>
    ${form >= 1 ? `<path d="m632 190 32 13 18-13 21 12 18-12 15 8 17-21 32-3 12 13 18-1 6 13 31 11 16 10 18-12M775 177l2-16 18-11m38 50 4 13 20 10" stroke="${core}" stroke-width="${form + 1.5}" fill="none"/>` : ''}
    ${form >= 2 ? `<g fill="${form === 3 ? '#ffd173' : '#f08859'}">
      <path d="M673 176 681 181 670 190 675 198 663 187Z M737 168 751 159 753 170 747 181 737 181Z M820 181 834 183 838 174 848 192 840 202Z M783 211 794 194 808 202 800 214Z"/>
      <path d="M684 141 691 128 709 133 704 143Z M869 142 881 134 887 149 875 155Z M905 179 919 162 925 177 914 183Z"/>
    </g>` : ''}
    <g class="limb">
      <path d="M778 210Q804 190 835 216Q842 231 830 252L818 265 839 277 845 290 824 300 798 294 785 282 782 266 759 255 756 231Z" fill="url(#lavaHide)"/>
      <path d="M790 215 818 213 832 226 824 243 803 251 777 241Z" fill="${plate}"/>
      <path d="M783 262 800 269 812 282 796 285Z" fill="${core}" stroke="none"/>
      <path d="M802 289 794 301 809 298 816 294 M817 293 815 305 829 301 833 294 M833 291 836 301 846 294 845 286" fill="#ffe3aa"/>
    </g>
    <g class="limb">
      <path d="M674 193Q703 189 722 207L715 233 687 254 680 273 696 281 694 294 662 299 638 289 637 274 648 246 650 218Z" fill="url(#lavaHide)"/>
      <path d="M664 212 685 200 705 207 702 225 681 241 660 233Z" fill="${plate}"/>
      <path d="M652 249 663 247 663 267 677 274 673 281 654 274Z" fill="${core}" stroke="none"/>
      <path d="M652 288 642 300 657 300 667 294 M669 293 666 306 679 301 686 294 M686 289 686 302 698 294 697 282" fill="#ffe3aa"/>
    </g>
    <g class="limb">
      <path d="M651 175Q626 143 601 150L585 147 566 158 549 163 533 180 526 193 534 207 571 211 609 209 634 217 658 201Z" fill="url(#lavaHide)"/>
      <path d="M589 155 608 148 625 155 616 172 591 174 571 182 550 181 560 170Z" fill="${plate}"/>
      <path d="M539 191 555 190 569 198 597 190 621 187 644 178 636 199 616 213 576 222 545 212Z" fill="#381e2b"/>
      <path d="M542 211 576 221 625 206 612 226 581 236 557 230 538 225Z" fill="url(#lavaBelly)"/>
      <path d="M545 196 551 211 561 198 M568 198 578 215 584 196 M593 193 601 208 610 189 M614 190 621 201 629 185" fill="#fff0bc" stroke-width="1.8"/>
      <path d="M593 175 615 163 632 170 618 180 601 181Z" fill="#ffd76d"/>
      <path d="M610 167 616 164 614 178 609 179Z" fill="#35131e" stroke="none"/>
      <path d="M585 173 598 166 614 162 628 166" stroke="${light}" fill="none"/>
      <path d="M546 183 556 177 562 184 554 188Z" fill="#25202b" stroke="none"/>
      ${form >= 2 ? '<path d="M528 201 516 207 537 209 527 214 553 216 565 209 544 204Z" fill="#ff9d5b" stroke="none"/>' : ''}
    </g>
  </g>`;
}

function background(form: number, wave: number) {
  const flecks = Array.from({ length: 23 + 7 * form }, (_, i) => {
    const x = 15 + (i * 151 + wave * 41) % 973, y = 37 + (i * 43) % 257;
    const radius = i % 5 === 0 ? 2.8 : 1.1;
    return `<circle cx="${x}" cy="${y}" r="${radius}" opacity="${.32 + (i % 4) * .13}"/>`;
  }).join('');
  return `<g>
    <defs>
      <linearGradient id="lavaSky" x2="0" y2="1"><stop stop-color="#231e3b"/><stop offset=".58" stop-color="${form >= 2 ? '#8d394b' : '#633b55'}"/><stop offset="1" stop-color="#e58162"/></linearGradient>
      <linearGradient id="lavaRiver" x2=".08" y2="1"><stop stop-color="#fa7950"/><stop offset=".55" stop-color="#fdaf57"/><stop offset="1" stop-color="#c43542"/></linearGradient>
      <radialGradient id="lavaVent"><stop stop-color="#ffc06c" stop-opacity=".85"/><stop offset="1" stop-color="#e65b45" stop-opacity="0"/></radialGradient>
    </defs>
    <path fill="url(#lavaSky)" d="M0 0H1000V350H0Z"/>
    <ellipse cx="257" cy="134" rx="285" ry="164" fill="url(#lavaVent)" opacity="${.56 + form * .13}"/>
    <path d="M140 120Q126 83 203 91 222 30 307 47 363 3 453 39 406 19 499 7H1000V30Q786 35 686 30 536 32 490 60 417 49 403 91 324 72 288 124Z" fill="#35273a" opacity=".72"/>
    <path d="M0 207 66 161 117 173 219 111 244 120 273 114 347 183 418 221 470 194 515 210 631 154 680 168 793 123 879 164 934 148 1000 197V296H0Z" fill="#513247"/>
    <path d="M111 194 219 111 244 120 273 114 349 184 293 153 252 136 242 167 276 199 230 185 202 153Z" fill="#a65553"/>
    <path d="M225 122 242 126 262 121 252 141 266 164 257 173 311 216 270 200 241 180 249 164 232 148Z" fill="#ff9159"/>
    <path d="M0 216 86 198 142 210 191 192 216 224 327 243 378 229 421 252 487 221 585 211 610 231 705 225 765 188 865 207 1000 190V350H0Z" fill="#3b2939"/>
    <path d="M261 222 319 237 449 241 518 257 652 264 696 284 846 299 910 324 1000 329V350H289L490 322 548 300 484 285 353 270 332 250Z" fill="url(#lavaRiver)"/>
    <path class="breakers" d="M278 229 403 245 442 253 375 253 345 243ZM453 265 571 263 622 275 532 274ZM552 293 655 281 712 293 645 298 607 312 733 311 827 325 795 334 607 328 480 351H321Z" fill="#ffe398" opacity=".75"/>
    <path d="M0 260 92 252 152 267 229 252 335 267 302 280 389 295 432 312 360 319 290 350H0ZM1000 234 901 245 840 259 763 274 805 291 903 305 964 325 1000 329Z" fill="#231d2a"/>
    <path d="M0 264 88 253 153 272 236 256 324 268 242 264 184 283 130 282 105 275 59 272 0 282ZM858 260 903 247 1000 238 964 250 913 259 837 276 788 279Z" fill="#60414a"/>
    <g class="icefall" fill="#ccae9d" opacity=".44">${flecks}</g>
    <g class="seaSpray" fill="#ffcc7d"><path d="M245 133 250 115 254 135ZM237 111 230 97 242 105ZM270 120 279 106 280 121ZM653 278 661 266 664 281ZM743 303 749 283 754 304Z"/><circle cx="225" cy="108" r="3"/><circle cx="265" cy="90" r="2"/><circle cx="663" cy="265" r="2"/></g>
    ${form > 1 ? '<path d="M209 151 221 117 212 92 230 106 245 79 256 111 266 103 278 143Z" fill="#ffa35f" opacity=".56"/><path d="M218 121 203 76 228 103 244 51 255 96 276 71 272 123Z" fill="url(#lavaVent)" class="starlight"/>' : ''}
  </g>`;
}

export const lavaStage: BossStage = { body, background, color: '#ff8756', viewBox: '508 16 486 309' };
