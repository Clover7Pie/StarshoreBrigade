import type { BossStage } from '../../commissions';

const ash = '#dcae99';
const flame = ['#6b4b71', '#aa4778', '#ec895e', '#ecc28a'];

function body(form: number) {
  const edge = flame[form];
  const mane = Array.from({ length: 5 + form }, (_, i) => {
    const x = 652 + i * 25, y = 134 + Math.abs(i - 3) * 7;
    return `<path d="M${x - 44} ${y + 45}q39-42 27-64q23 15 32-30q12 29 10 55q14-8 24-16q-4 29-38 54Z" fill="url(#wolfFlame)"/>`;
  }).join('');
  const emberPlates = Array.from({ length: form + 2 }, (_, i) => {
    const x = 694 + 31 * i, y = 176 + 6 * (i % 2);
    return `<path d="M${x} ${y}l29-7-14 17-24 8Z" fill="${edge}" opacity=".68"/>`;
  }).join('');
  const halo = form === 3 ? 77 : 42 + form * 9;
  return `<g data-eclipse-form="${form}" stroke="#17121e" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="wolfCoat" x2=".25" y2="1"><stop stop-color="#715171"/><stop offset=".45" stop-color="#452b51"/><stop offset="1" stop-color="#21172e"/></linearGradient>
      <linearGradient id="wolfFlame" x2=".16" y2="1"><stop stop-color="${edge}"/><stop offset=".32" stop-color="#41233e"/><stop offset="1" stop-color="#1b1024"/></linearGradient>
      <radialGradient id="wolfGlow"><stop stop-color="${edge}" stop-opacity=".6"/><stop offset="1" stop-color="${edge}" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="752" cy="297" rx="217" ry="24" fill="#1c1126" opacity=".67" stroke="none"/>
    <g class="eclipseRing" transform="translate(804 116)" stroke="none">
      <circle r="${halo + 39}" fill="url(#wolfGlow)"/>
      <g class="eclipseSun"><circle r="${halo}" fill="#281524" stroke="#ffad77" stroke-width="7"/><circle r="${halo + 11}" fill="none" stroke="#ef8763" stroke-width="2" stroke-dasharray="15 9 2 9"/>
      <path d="M0-${halo + 18}l8 12-8 9-8-9ZM${halo + 18} 0l-12 8-9-8 9-8Z" fill="#ffc39b"/></g>
      <g class="eclipseMoon"><circle r="${halo}" fill="#271a3f" stroke="#c2b0ff" stroke-width="2"/><path d="M-${halo} 0A${halo} ${halo} 0 1 0 0-${halo}A${halo - 4} ${halo - 4} 0 1 1 -${halo} 0Z" fill="#c2b0ff"/><circle r="${halo + 12}" fill="none" stroke="#916ddd" stroke-dasharray="6 10"/></g>
      ${form === 3 ? `<circle cx="-31" cy="12" r="${halo - 11}" fill="none" stroke="#f1d1b1" stroke-width="2" opacity=".77"/>` : ''}
    </g>
    <path class="limb" d="M858 184q59-19 81-63q18-43 12-55q21 10 23 38l14-24q0 69-45 110q-28 23-78 39Z" fill="url(#wolfFlame)"/>
    <path d="M895 209q40-26 56-60q-4 31-22 52l18-3q-21 21-43 31Z" fill="${edge}" stroke="none" opacity=".58"/>
    <path d="M710 195l36 10-27 49-8 31 16 14-45 1-6-10 6-50ZM845 212l41-1 20 28-24 29-1 20 19 10-52 1-4-13 14-35-24-16Z" fill="#241a33"/>
    <path d="M608 185q28-33 71-36q31-10 75 15q57 32 102 15q49-20 59 6q13 32-34 55l-83 1-70-27q-48 25-93 15Z" fill="url(#wolfCoat)"/>
    <g class="eclipseMane">${mane}</g>
    <path d="M674 184q7 28 34 43q-32-4-47-15l-11 23q-32-18-33-40Z" fill="#493350"/>
    ${emberPlates}
    <path d="M748 169q49 30 108 12q30-9 45-4m-192 15q26 18 52 26" fill="none" stroke="${edge}" stroke-width="2" opacity=".73"/>
    <path class="limb" d="M661 216q13-8 29 6l-15 31-19 18-3 24 16 7-50 2-5-7 10-36 16-31Z" fill="url(#wolfCoat)"/>
    <path class="limb" d="M869 195q27 1 33 31l-13 34 10 25 22 16-53 1-5-11-5-27 11-27-28-13Z" fill="url(#wolfCoat)"/>
    <path d="M623 154l-17-34-8-39 31 24 18 27 10 30-42 91-17-16 6-26-20 8-37-9-23-15 8-17 32-6 22-22-1-34 25 12Z" fill="url(#wolfCoat)"/>
    <path d="M590 152l-2-19 23 16-7 5ZM611 126l-8-31 22 19 8 18Z" fill="${edge}" stroke="none" opacity=".61"/>
    <path d="M528 189l21-6-3 12-11 6-10-6Z" fill="#160f23"/>
    <path d="M549 200l22 1 21-11-9 14-23 4Z" fill="#211225" stroke="none"/>
    <path d="M570 202l8-3-4 9Z" fill="#f1d9c1" stroke="none"/>
    <path d="M566 173l28-8-12 12-12 1Z" fill="${form > 0 ? '#ffddac' : '#efb2a1'}" stroke="${edge}"/>
    <path d="M594 180q20-17 40-31q-8 24-29 42l18-8q-8 16-24 24l-7 26-5-22Z" fill="url(#wolfFlame)"/>
    <path d="M615 164l14-10-4 15-14 10ZM659 235l13-5-10 16-14 10ZM875 252l13-8-7 18-4 11Z" fill="${edge}" stroke="none" opacity=".65"/>
    ${form >= 2 ? `<path d="M628 114q36-20 48-54q4 30-19 66l-25 21Z" fill="url(#wolfFlame)" stroke="${edge}"/>` : ''}
    ${form === 3 ? `<path d="M599 118q-9-10-13-31q21 8 33 24l-8 17Z" fill="${edge}" opacity=".91"/><path d="M644 171q21-25 56-28l-41 26-8 35-7-13Z" fill="${edge}" stroke="none"/>` : ''}
  </g>`;
}

function background(form: number, wave: number) {
  const ashField = Array.from({ length: 25 + 6 * form }, (_, i) => {
    const x = (37 + i * 167 + wave * 23) % 997;
    const y = 34 + (i * 119) % 286;
    return `<path d="M${x} ${y}l${3 + i % 4} -2 1 2-4 2Z" opacity="${.21 + .12 * (i % 5)}"/>`;
  }).join('');
  return `<g>
    <defs>
      <linearGradient id="eclipseSunSky" x2="0" y2="1"><stop stop-color="#261933"/><stop offset=".7" stop-color="#784253"/><stop offset="1" stop-color="#b36b59"/></linearGradient>
      <linearGradient id="eclipseMoonSky" x2="0" y2="1"><stop stop-color="#151a3b"/><stop offset=".7" stop-color="#423469"/><stop offset="1" stop-color="#82658f"/></linearGradient>
    </defs>
    <path class="eclipseSun" d="M0 0H1000V350H0Z" fill="url(#eclipseSunSky)"/>
    <path class="eclipseMoon" d="M0 0H1000V350H0Z" fill="url(#eclipseMoonSky)"/>
    <path d="M0 164L107 120l94 18 107 50 86-68 69 24 109-33 57 31 88-39 151 30 132-49v266H0Z" fill="#30233d" opacity=".81"/>
    <path d="M0 217Q173 148 326 229q81 20 125-15 98-36 240-12 109 30 161 1l148-14v161H0Z" fill="#3e293f"/>
    <path d="M0 279q108-23 171-10l129-18 130 21 122-17 141 20 148-23 159 17v81H0Z" fill="#553940"/>
    <path d="M0 314l220-32 114 12 163-7 152 22 161-19 190 35v25H0Z" fill="#423039"/>
    <path d="M0 342l166-28 91 9 67-14 146 4 65-12 157 26 135-12 173 27v8H0Z" fill="#35283a"/>
    <g fill="#261d30" stroke="#674754" stroke-width="2"><path d="M143 242l6-83 14-22 10 18 4 87ZM272 273l16-62 22-15 5 74ZM935 277l-7-84 10-17 12 27 8 73Z"/></g>
    <g stroke="${ash}" opacity=".39" stroke-width="1.6"><path d="M156 173l8 12-10 9m143 34 7 8-9 11m641-34 10 12-7 16" fill="none"/></g>
    <g class="eclipseAsh" fill="${ash}">${ashField}</g>
  </g>`;
}

export const eclipseStage: BossStage = { body, background, color: '#e4a086' };
