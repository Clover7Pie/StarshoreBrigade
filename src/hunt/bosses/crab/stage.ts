import type { BossStage } from '../../commissions';
import { coast } from '../coast';

function body(form: number) {
  return `
  <g id="crabSet">
    <defs>
     <linearGradient id="scarlet" x2=".25" y2="1"><stop stop-color="#ffcf74"/><stop offset=".36" stop-color="#fe7747"/><stop offset="1" stop-color="#bf3043"/></linearGradient>
     <linearGradient id="reef" x2=".08" y2="1"><stop stop-color="#7ce7dd"/><stop offset=".4" stop-color="#218aa9"/><stop offset="1" stop-color="#16385f"/></linearGradient>
     <g id="crabLeg" stroke="#1e2447" stroke-width="3" stroke-linejoin="round">
      <path d="M0 0 56 -18 95 1 115 61 89 50 73 20 39 28 9 22Z" fill="url(#scarlet)"/>
      <path d="M73 20 95 1 115 61 89 50Z" fill="#c34948"/>
      <path d="M89 50 107 39 115 61Z" fill="#fff4bc"/>
      <path d="M19 2 55 -10 84 0 69 4 56 0Z" fill="#ffda91" stroke="none"/>
     </g>
     <g id="pincer" stroke="#261d40" stroke-width="3.5" stroke-linejoin="round">
      <path d="M35 65Q-8 41 -27 -13L-61 -48 -32 -45Q30 -28 49 6L32 7 50 25 41 35 22 22 24 35 -1 19Q4 41 35 65Z" fill="url(#scarlet)"/>
      <path d="M-54 -45 -15 -40 4 -26 -24 -29 -31 -18Z" fill="#fff1ae" stroke="none"/>
      <path d="M50 68 Q92 64 85 13L72 -3 77 11 68 16 65 5 54 14 55 26 40 25 45 40 15 42 -18 20 -49 3 -37 30Q-11 87 50 68Z" fill="url(#scarlet)"/>
      <path d="M-43 11 -14 25 6 39 -19 36 -23 43Z" fill="#ffecae" stroke="none"/>
      <path d="M-8 49 Q38 71 71 32L68 53Q44 75 -8 49Z" fill="#a92f4d" stroke="none"/>
      <path d="M18 49 26 39 33 50 25 57Z" fill="#9bfffb"/>
     </g>
    </defs>
    <ellipse cx="769" cy="304" rx="204" ry="17" fill="#031935" opacity=".7"/>
    <g id="tideBeast">
     <use href="#crabLeg" transform="translate(831 211) scale(1.23 .94)"/>
     <use href="#crabLeg" transform="translate(813 232) scale(1.18 .98)"/>
     <use href="#crabLeg" transform="translate(787 253) scale(1.05 .92)"/>
     <use href="#crabLeg" transform="translate(696 214) scale(-1.25 .93)"/>
     <use href="#crabLeg" transform="translate(710 233) scale(-1.22 1)"/>
     <use href="#crabLeg" transform="translate(745 253) scale(-1.13 .94)"/>
     <g id="crabRight">
      <path d="M809 221Q872 253 895 208L917 160 887 137 851 193 811 170Z" fill="url(#scarlet)" stroke="#221e40" stroke-width="4"/>
      <use href="#pincer" transform="translate(920 136) scale(-.89 .92) rotate(6)"/>
     </g>
     <g stroke="#202040" stroke-width="3.7" stroke-linejoin="round">
      <path d="M658 182 633 121 683 142 692 91 729 123 760 79 800 119 844 89 838 140 897 118 858 192Z" fill="url(#reef)"/>
      ${form >= 1 ? `
      <path class="reefCrest" d="M677 144 687 96 720 131 757 68 797 128 842 88 832 139 874 122 853 171Z" fill="#6cf7e1"/>
      <path class="reefCrest" d="M736 112 757 68 771 98 757 91Z" fill="#fffad9" stroke="none"/>` : ''}
      <path d="M632 188 658 169Q752 79 860 158L874 145 864 178 885 185 849 246 786 276 687 269 655 244Z" fill="url(#scarlet)"/>
      <path d="M656 177 690 151 724 142 696 170Z M800 154 855 167 825 174Z" fill="#ffe4a3" stroke="none"/>
      <path d="M666 227 738 210 849 222 831 251 789 278 703 271Z" fill="#ffd88c"/>
      <path d="M689 235 762 242 827 232 777 258 711 254Z" fill="#e39462" stroke="none"/>
      <path d="M645 186 688 170 732 187 793 167 857 183 807 217 765 215 737 228 677 213Z" fill="#2c2447"/>
      <path d="M659 184 712 199 690 208 673 202Z M751 199 809 180 790 202 772 210Z" fill="#94fff3" stroke="#0c314b"/>
      <path d="M677 184 690 202 696 190 M771 193 775 207 786 184" fill="#12213d" stroke="none"/>
      <path d="M716 208 739 181 764 204 741 224Z" fill="url(#reef)"/>
      <path d="M681 219 706 222 719 242 733 231 733 260 702 248Z M808 219 776 224 760 242 747 233 744 261 782 249Z" fill="#ffedb5"/>
      <path d="M713 151 739 123 773 149 739 184Z" fill="#ffdc86"/>
      <path d="M725 149 739 133 757 149 739 171Z" fill="#3dbab7"/>
      <path d="M729 147 740 137 743 144 732 154Z" fill="#dcffff" stroke="none"/>
      ${form >= 2 ? `
      <path fill="#315a83" d="M660 157 639 92 690 142 684 165Z M823 146 877 91 858 159 846 173Z"/>
      <path fill="#8afafa" stroke="none" d="M650 111 667 150 677 144Z M862 116 844 145 852 152Z"/>` : ''}
      ${form === 3 ? `
      <g class="reefLava" stroke="#ffe785" stroke-width="4" fill="none">
       <path d="M793 132 813 156 838 150 824 172M831 228 811 249 823 251 801 265M662 157 676 158 691 138"/>
      </g>
      <path fill="#fff19a" d="M711 134 689 71 727 101 754 36 783 100 823 66 793 137 775 115 741 132Z"/>
      <path fill="#dc4442" d="M741 102 755 65 768 102 751 116Z"/>` : ''}
     </g>
     <g id="crabLeft">
      <path d="M683 193 671 237 628 228 595 185 636 158 647 196Z" stroke="#2a2041" stroke-width="4" fill="#d44b3f"/>
      <use href="#pincer" transform="translate(579 139) scale(.99 1.1) rotate(-12)"/>
     </g>
    </g>
    <g fill="#94eefd" opacity=".8"><path d="M532 292 574 303 566 288 601 301 649 304 570 307ZM888 312 952 302 989 277 962 305 985 305Z"/><circle cx="569" cy="278" r="4"/><circle cx="963" cy="277" r="5"/></g>
  </g>`;
}

function shallows(form: number) {
  const foam = Array.from({ length: 22 + form * 12 }, (_, i) => {
    const x = 8 + i * 113 % 992;
    const y = 303 - i * 59 % (45 + form * 22);
    return `<circle cx="${x}" cy="${y}" r="${2 + i % 5}" opacity=".${4 + i % 6}"/>`;
  }).join('');
  return `${coast}
    <path fill="#71333e" d="M0 258 41 188 74 216 84 201 175 282ZM835 284 918 206 926 230 987 176 1000 182V283Z"/>
    <path fill="#ef8359" d="M7 251 41 189 70 215 46 204 37 225ZM912 246 985 176 1000 181 965 212 974 201Z"/>
    <g transform="translate(0 ${-form * 13})">
      <g class="breakers">
        <path fill="#1d87a9" stroke="#c2fffc" stroke-width="6" d="M-50 273Q19 243 85 268T227 274T342 263Q430 290 495 271Q584 225 625 274Q596 268 588 289Q673 310 793 263T1060 256V420H-50Z"/>
        <path fill="#43c6d6" d="M-23 284Q50 252 123 288L78 278 103 288ZM424 293Q562 232 613 268L578 270 586 285 543 270ZM784 279Q901 209 1027 268Q896 244 784 279Z"/>
        <path fill="#edfffe" d="M449 300Q514 254 535 245Q522 253 503 279L549 263 517 290ZM869 301L919 261 904 288 970 271 928 302ZM80 299L36 247 47 276 18 266Z"/>
      </g>
    </g>
    <g class="seaSpray" stroke="#aafafa" stroke-width="2" fill="#e7fff9" fill-opacity=".5">${foam}</g>`;
}

export const crabStage: BossStage = {
  color: '#ffce80', viewBox: '499 20 505 310', body,
  background: shallows,
};
