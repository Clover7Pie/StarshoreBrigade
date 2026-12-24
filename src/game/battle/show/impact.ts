// 打中的那一刻要出現什麼。每一級多一層東西，三連開始有明顯的重量，五連以上整個畫面定住。
import type { SwordArt } from '../../puppet/types';
import type { Effects, RibbonLook } from '../../stage/effects/effects';
import type { Stage } from '../../stage/stage';
import type { Tier } from './choreo';
import type { Contact } from './fighter';

interface Force {
  /** 劍光伸到劍長的幾倍、幾層、留多久。 */
  readonly reach: number; readonly layers: number; readonly life: number;
  /** 火花、碎片各幾片，星芒和斬痕多大（公尺）。 */
  readonly sparks: number; readonly shards: number; readonly star: number; readonly cut: number;
  /** 鏡頭：推近多少、震多大。 */
  readonly push: number; readonly shake: number;
  /** 首領：退多少、定格幾毫秒、閃多白。 */
  readonly knock: number; readonly hold: number; readonly white: number;
}
export const forces: Readonly<Record<Tier, Force>> = {
  1: { reach: 1.12, layers: 1, life: 210, sparks: 7, shards: 0, star: .5, cut: 1.1, push: 0, shake: .14, knock: .08, hold: 0, white: .22 },
  2: { reach: 1.3, layers: 1, life: 230, sparks: 11, shards: 3, star: .68, cut: 1.7, push: 0, shake: .26, knock: .15, hold: 30, white: .4 },
  3: { reach: 1.62, layers: 2, life: 300, sparks: 18, shards: 8, star: 1.05, cut: 2.7, push: .075, shake: .62, knock: .34, hold: 70, white: .5 },
  4: { reach: 1.8, layers: 2, life: 310, sparks: 22, shards: 10, star: 1.2, cut: 3.3, push: .09, shake: .7, knock: .4, hold: 70, white: .55 },
  5: { reach: 2.25, layers: 3, life: 420, sparks: 34, shards: 18, star: 1.75, cut: 5.4, push: .2, shake: 1.15, knock: .66, hold: 130, white: .8 },
};

/** 這一刀的劍光。隊友的小一號、淡一點，玩家自己的最亮。 */
export function ribbonsFor(tier: Tier, { light }: SwordArt, mine: boolean): RibbonLook[] {
  const { reach, layers, life } = forces[tier], k = mine ? 1 : .72, main: RibbonLook = { light, reach: reach * k, from: tier >= 3 ? .18 : .34, life, alpha: mine ? 1 : .85 };
  return [
    ...layers >= 3 && mine ? [{ light: [light[1], light[2], light[2]] as const, reach: reach * 1.28, from: .7, life: life * .8, alpha: .8 }] : [],
    main,
    ...layers >= 2 && mine ? [{ light, reach: reach * 1.16, from: 1.02, life: life * .9, wire: true }] : [],
  ];
}

const spread = (n: number) => ((n * .618034) % 1) * 2 - 1;

/** seed 讓每一刀的火花方向不同，但同一刀永遠一樣。shell 是首領碎片的顏色。 */
export function burst(effects: Effects, stage: Stage, tier: Tier, { light, glow }: SwordArt, { x, y, z, angle }: Contact, { mine, seed, shell, accent }: { readonly mine: boolean; readonly seed: number; readonly shell: readonly [string, string]; readonly accent: string }) {
  const force = forces[tier], k = mine ? 1 : .6, at = [x, y, z + .1] as const, many = (n: number) => Math.round(n * (mine ? 1 : .4) * (stage.level === 'low' ? .6 : 1)), [white, tint, deep] = light;
  // 斬痕：順著劍揮的方向，一條又長又細的光劃過首領
  effects.add({ shape: 'cut', at, life: 130 + tier * 34, size: (.035 + tier * .016) * k, long: force.cut * k / (.035 + tier * .016) / 2, angle, core: '#ffffff', tint });
  if (tier >= 4) effects.add({ shape: 'cut', at: [x + .1, y + .1, z + .1], life: 190, wait: 34, size: .06 * k, long: force.cut * k * .72 / .12, angle: angle + 1.9, core: '#ffffff', tint: deep });
  // 撞擊的星芒：深色在下、白色在上，亮天空前也看得見
  effects.add({ shape: 'star', at, life: 120 + tier * 22, size: force.star * k * 1.22, angle: seed * 1.7, core: deep, tint: deep });
  effects.add({ shape: 'star', at, life: 110 + tier * 22, size: force.star * k, angle: seed * 1.7 + .12, core: '#ffffff', tint });
  if (tier >= 2 && mine) effects.add({ shape: 'ring', at, life: 200 + tier * 36, size: (.45 + tier * .34) * k, angle: seed, flat: tier >= 3 ? .8 : 1, core: '#ffffff', tint });
  if (tier >= 3 && mine) {
    // 腳邊的震波和揚起的沙：重擊才有
    effects.under({ shape: 'ring', at: [x - .3, .06, z], life: 380, size: 1.3 + tier * .42, flat: .2, angle: seed, core: '#ffffff', tint: '#fff1cf' });
    for (let i = 0; i < 4 + tier; i++) { const side = i % 2 ? 1 : -1; effects.under({ shape: 'puff', at: [x - .3 + side * .25 * i * .5, .16, z - .02], life: 420 + 40 * i, wait: 12, size: .24 + .055 * (i % 4) + tier * .02, fly: [side * (2.2 + i * .42), .9 + .25 * (i % 3)], drag: 5, angle: i, core: '#fff6df', tint: '#dcbf94' }); }
  }
  if (tier === 5) {
    effects.add({ shape: 'rays', at, life: 260, size: 3.1 * k, angle: seed, core: '#ffffff', tint });
    effects.add({ shape: 'ring', at, life: 460, wait: 40, size: 3.3 * k, angle: seed + 2, flat: .62, core: '#ffffff', tint });
  }
  // 火花：大多往劍揮的方向噴，少數反彈
  for (let i = 0, n = many(force.sparks); i < n; i++) {
    const s = spread(i + seed * 3), out = i % 4 === 3 ? Math.PI : 0, way = angle + out + s * (.75 + tier * .06), fast = (3.6 + tier * 1.5) * (.45 + .75 * Math.abs(spread(i * 2.3 + seed))) * (out ? .6 : 1);
    effects.add({ shape: 'spark', at: [x + .05 * s, y + .05 * spread(i * 1.7), z + .12], life: 200 + tier * 36 + 130 * Math.abs(spread(i * 3.1)), size: (.026 + .007 * tier) * (.7 + .6 * Math.abs(s)) * (mine ? 1 : .8), long: 6.5 + tier * .7, fly: [Math.cos(way) * fast, Math.sin(way) * fast + 1], fall: 7, drag: 3.2, core: '#ffffff', tint: i % 3 === 2 ? accent : i % 3 ? tint : glow });
  }
  // 首領身上敲下來的碎片
  for (let i = 0, n = many(force.shards); i < n; i++) {
    const s = spread(i * 1.31 + seed), up = 2.6 + 3.4 * Math.abs(spread(i * 2.7 + seed)) + tier * .35;
    effects.add({ shape: 'shard', at: [x + .25 * s, y + .12 * spread(i + 4), z + .08], life: 560 + 240 * Math.abs(s), size: .075 + .06 * Math.abs(spread(i * 1.9)) + tier * .008, fly: [s * (2.2 + tier * .7) + .8, up], fall: 15, drag: .5, angle: i * 1.3, spin: 9 * s, core: shell[0], tint: shell[1] });
  }
  if (!mine) { if (tier >= 3) stage.shake(.14, .16); return; }
  stage.shake(force.shake, .2 + tier * .055);
  if (stage.calm) return;
  if (force.push) stage.push({ to: [x + .4, y, 0], by: force.push, seconds: tier === 5 ? .05 : .07, hold: tier === 5 ? .2 : .05, back: tier === 5 ? .5 : .26 });
}

/** 衝過去留下的殘光：從原本站的地方拉到首領面前。 */
export function streak(effects: Effects, { light }: SwordArt, from: readonly [number, number, number], to: readonly [number, number, number], mine: boolean) {
  const dx = to[0] - from[0], dy = to[1] - from[1], long = Math.hypot(dx, dy), angle = Math.atan2(dy, dx), n = mine ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const up = (i / Math.max(1, n - 1) - .5) * 1.5, k = .5 + .5 * Math.abs(spread(i + 1)), size = .03 + .022 * (i % 2);
    effects.under({ shape: 'wedge', at: [from[0] + dx * (.42 + .1 * spread(i)), from[1] + dy * .5 + up + 1.15, to[2] - .1], life: 150 + 34 * i, wait: 14 * i, size, long: long * .5 * k / size, angle: angle + Math.PI, core: '#ffffff', tint: light[i % 2 ? 1 : 2], alpha: mine ? .95 : .7 });
  }
  for (let i = 0; i < 4; i++) effects.under({ shape: 'puff', at: [from[0] - .15 * i, .14 + from[1], from[2]], life: 300 + 60 * i, size: .2 + .05 * i, fly: [-2.4 - i * .7, .7], drag: 5, angle: i * 2, core: '#fff6df', tint: '#dcbf94' });
}
