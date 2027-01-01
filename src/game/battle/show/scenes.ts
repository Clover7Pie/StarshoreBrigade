// 三段大場面的時間表。數字是毫秒；首領的動作照 `beats` 對時間，換一隻首領也不用改這裡。
import type { Effects } from '../../stage/effects/effects';
import type { Stage } from '../../stage/stage';
import type { SwordArt } from '../../puppet/types';
import type { Scene } from './drama';
import type { Contact, Fighter } from './fighter';
import type { BossBattleDef } from '../../bosses/battle';
import type { Foe } from './foe';
import type { Titles } from './titles';

export interface Troupe {
  readonly stage: Stage; readonly effects: Effects; readonly foe: Foe; readonly fighters: readonly Fighter[]; readonly titles: Titles;
  /** 玩家操作的那位。 */
  lead(): Fighter;
  readonly name: string; readonly forms: readonly string[];
  /** 離開身體的核心是什麼顏色。 */
  readonly gem: Gem;
  /** 聲音和音樂由介面放。 */
  readonly news: News;
  /** 天色平靜下來時，天象也一起恢復，花幾秒。 */
  clear?(seconds: number): void;
  /** 打倒後天空停在第幾階。 */
  calmSky(): number;
  /** 這隻首領自己的鏡頭。 */
  readonly closeups?: BossBattleDef['closeups'];
  /** 倒下的第幾毫秒發出最後一聲，和 `foe.beats.defeat` 同一個時鐘。沒寫就沒有。 */
  readonly lament?: number | undefined;
}
export interface News {
  /** 首領落地、咆哮、出招打下來，核心衝出來。 */
  noise(what: 'land' | 'roar' | 'attack' | 'core'): void;
  /** 月亮裂了、碎了、砸到地上。 */
  moon?(what: 'crack' | 'shatter' | 'crash', mine: boolean): void;
  /** 換到第幾階的樣子，和天色同一刻。 */
  evolved(to: number): void;
  /** 天象換成 0 日蝕、1 月蝕，和天色同一刻。 */
  turned?(moon: 0 | 1): void;
  /** 打倒了，音樂先停。 */
  beaten(): void;
  /** 倒下之前最後一聲。跳過就不會叫到。 */
  lament?(): void;
  /** 大字出來的那一刻。 */
  won(): void;
  /** 結局看過了沒。 */
  ended?(): boolean;
}
/** 核心各處的顏色。原本是藍的；首領在自己的 `battle.ts` 寫了 `core` 就照牠的三個顏色配。 */
const blue = { main: '#58d8ff', face: '#8fe8ff', deep: '#1f7fe0', shade: '#2a8fe8', pale: '#9befff', rays: '#8fe4ff', haze: '#bff0ff', flash: '#d8f6ff' };
export type Gem = typeof blue;
export const gemOf = (core?: readonly [light: string, main: string, deep: string]): Gem => core ? { main: core[1], face: core[0], deep: core[2], shade: core[2], pale: core[0], rays: core[0], haze: core[0], flash: core[0] } : blue;
type Spot = readonly [x: number, y: number, z: number];
/** 平均分布又看不出規律的 -1～1。 */
const spread = (n: number) => ((n * .618034) % 1) * 2 - 1;
/** 每一階的顏色：亮的和暗的。 */
const heats = [['#ffffff', '#ffd23c'], ['#fff0c2', '#ff7a1c'], ['#ffe1e1', '#ff2440'], ['#f3dcff', '#9a3cff']] as const;

/** 往外炸開的一圈：光芒、兩道衝擊波、貼地的震波、碎片。 */
function blast({ effects }: Troupe, [x, y, z]: Spot, core: string, tint: string, size: number) {
  const at = [x, y, z + .1] as const;
  effects.add({ shape: 'rays', at, life: 380, size: 3.4 * size, angle: .3, core, tint });
  effects.add({ shape: 'ring', at, life: 460, size: 2.6 * size, angle: 1, core, tint });
  effects.add({ shape: 'ring', at, life: 620, wait: 70, size: 4 * size, angle: 3, flat: .7, core, tint });
  effects.under({ shape: 'ring', at: [x, .06, z], life: 620, size: 5 * size, flat: .2, angle: 2, core: '#ffffff', tint: '#fff1cf' });
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + spread(i) * .2, fast = (6 + 5 * Math.abs(spread(i * 2.3))) * size; effects.add({ shape: 'spark', at, life: 420 + 200 * Math.abs(spread(i * 3.1)), size: .07, long: 9, fly: [Math.cos(a) * fast, Math.sin(a) * fast + 1], fall: 5, drag: 2.4, core, tint }); }
}
/** 落地揚起的沙，往兩邊滾。 */
function dust({ effects }: Troupe, x: number, z: number, n: number, size = 1) {
  for (let i = 0; i < n; i++) { const s = i / (n - 1) * 2 - 1; effects[i % 3 ? 'under' : 'add']({ shape: 'puff', at: [x + s * 2.4, .22, z + (i % 3 ? -.05 : .1)], life: 520 + 110 * (i * 7 % 4), size: (.3 + .17 * (i * 5 % 4)) * size, fly: [s * (6 + 2 * (i % 3)), .9 + .8 * (i * 3 % 4)], drag: 4, angle: i, core: '#fff6df', tint: '#dcbf94' }); }
}
/** 地上的石子被震得跳起來。 */
function rattle({ effects }: Troupe, x: number, z: number, n: number, high: number) {
  for (let i = 0; i < n; i++) { const s = spread(i + .5); effects.add({ shape: 'shard', at: [x + s * 3.6, .05, z + .2], life: 420 + 90 * (i % 4), wait: i * 13 % 160, size: .05 + .035 * (i % 3), fly: [s * .8, high * (.7 + .5 * Math.abs(spread(i * 2.7)))], fall: 15, angle: i, spin: 8 * s, core: '#fff0d2', tint: '#b98d5e' }); }
}

/** 登場前的一小段，載入畫面正在淡出：場上空著，只有地面在震。 */
const hush = 280;
/** 登場：地面震動 → 剪影砸下來 → 咆哮、名牌 → 鏡頭回到隊伍。done 是可以開打了。 */
export function opening(troupe: Troupe, done: () => void): Scene {
  const { stage, foe, titles, news, name, forms } = troupe, { land, roar, leave: stay = 720 } = foe.beats.enter, { frame = [.58, .43 - foe.raise], by = .52 - foe.raise * .7 } = troupe.closeups?.enter ?? {}, down = hush + land, shout = hush + roar, leave = shout + stay;
  return {
    name: 'opening', bare: [0, leave + 60], long: leave + 420,
    // 還沒砸下來之前，牠停在畫面外。
    pace: at => at < hush ? 0 : 1,
    beats: [
      [0, () => {
        foe.enter(); foe.dark = .94; titles.rehearse(name, forms[0]!);
        stage.focus({ to: [foe.x - .5, 2, foe.z], frame: [.57, .5], by: .34, seconds: 0 });
        stage.shake(.4, 1); rattle(troupe, foe.x, foe.z, 14, 2.4); dust(troupe, foe.x, foe.z, 5, .6);
      }],
      [hush, () => rattle(troupe, foe.x, foe.z, 14, 3.4)],
      [down, () => {
        news.noise('land');
        stage.shake(1.5, .5); stage.focus({ to: [foe.x - .5, 2, foe.z], frame: [.57, .49], by: .44, seconds: .07 });
        dust(troupe, foe.x, foe.z, 15, 1.35); rattle(troupe, foe.x, foe.z, 18, 6);
        troupe.effects.under({ shape: 'ring', at: [foe.x, .06, foe.z], life: 560, size: 6.5, flat: .2, angle: 2, core: '#ffffff', tint: '#fff1cf' });
      }],
      [shout, () => {
        foe.dark = 0; foe.jolt(0, 0, .5);
        stage.focus({ to: [foe.x - .5, 2.2, foe.z], frame, by, lean: -.03, seconds: .09 }); news.noise('roar');
        stage.flash(.16, .12, '#ff9a8c'); stage.shake(1.1, .7);
        const [x, y, z] = foe.where('face');
        troupe.effects.hush(.6, 380, stage.screen(x, y, z), '#ff5f6d');
        for (let i = 0; i < 3; i++) troupe.effects.add({ shape: 'ring', at: [x, y, z + .1], life: 520, wait: i * 110, size: 3 + i * 1.3, angle: i * 2, core: '#ffffff', tint: '#ff5f6d' });
        titles.name(name, forms[0]!, stage.calm);
        for (const fighter of troupe.fighters) fighter.pose('guard');
      }],
      [leave - 120, () => { stage.home(.46, true); titles.leave(); }],
    ],
    end(skipped) {
      foe.dark = 0; titles.leave(true);
      if (skipped) { foe.rest(); stage.home(.16); }
      done();
    },
  };
}

/** 換階：光往核心縮 → 炸開，外觀和天色一起變 → 名稱大字。burst 只能做一次，由外面擋。 */
export function ascend(troupe: Troupe, to: number, burst: () => void): Scene {
  const { stage, effects, foe, titles, name, forms } = troupe, { burst: at, leave: stay = 860 } = foe.beats.evolve, { frame = [.6, .45], by } = troupe.closeups?.evolve ?? {}, [core, tint] = heats[to]!, leave = at + stay;
  return {
    name: 'evolve', bare: [0, leave + 40], long: leave + 260,
    beats: [
      [0, () => {
        foe.evolve(to);
        const [x, y, z] = foe.where('core');
        stage.focus({ to: [foe.x - .4, 2, foe.z], frame, by: by === undefined ? .26 : by * .7, seconds: at / 1000 });
        effects.hush(.8, at + 60, stage.screen(x, y, z), core, .22);
        for (let i = 0; i < 34; i++) { const a = i * 2.4, far = 3 + 1.4 * Math.abs(spread(i * 1.7)), wait = i * 7 % 150, life = at - wait; effects.add({ shape: 'spark', at: [x + Math.cos(a) * far, y + Math.sin(a) * far * .8, z + .1], life, wait, size: .055, long: 9, fly: [-Math.cos(a) * far * 1000 / life, -Math.sin(a) * far * 800 / life], core, tint }); }
      }],
      [at, () => {
        burst();
        const [x, y, z] = foe.where('core');
        blast(troupe, [x, y, z], core, tint, 1.25); dust(troupe, foe.x, foe.z, 11); rattle(troupe, foe.x, foe.z, 16, 6);
        stage.flash(.3, .14, tint); stage.shake(1.4, .6);
        stage.focus({ to: [foe.x - .4, 2, foe.z], frame, by: by ?? .42, lean: -.035, seconds: .06 });
        titles.form(to + 1, forms[to]!, name, stage.calm);
      }],
      [leave - 130, () => { stage.home(.42, true); titles.leave(); }],
    ],
    end(skipped) {
      burst(); titles.leave(true);
      if (skipped) { foe.rest(); foe.form(to); stage.home(.16); }
    },
  };
}

/** 最後一刀：在哪裡、誰的劍、多少傷害、誰打的（沒有特定的人就不寫）。 */
export interface LastBlow { readonly contact: Contact; readonly sword: SwordArt; readonly points: number; readonly by?: Fighter }
/** 定格多久、慢動作到什麼時候、多久恢復正常。 */
const freeze = 130, crawl = 780, wake = 260, slowest = .2;
const slowed = (at: number) => at < freeze ? 0 : at < crawl ? slowest : at < crawl + wake ? slowest + (1 - slowest) * (at - crawl) / wake : 1;
/** 慢動作總共讓首領晚了幾毫秒。 */
const late = freeze + (crawl - freeze) * (1 - slowest) + wake * (1 - slowest) / 2;

/** 打贏之後的鏡頭：隊伍在前、平靜下來的首領在旁邊。 */
function together({ stage, foe, lead }: Troupe, seconds: number) { stage.focus({ to: [(lead().x + foe.x) / 2 - .9, 1.3, .4], frame: [.5, .71], by: .12, seconds, soft: true }); }

/** 最後一擊：定格 → 慢動作 → 核心衝出來 → 巨獸平靜 → 核心飛向隊伍 → 歡呼、大字。簡化演出時不定格、不放慢。 */
export function finish(troupe: Troupe, { contact: { x, y, z, angle }, sword, points, by }: LastBlow): Scene {
  const { stage, effects, foe, fighters, titles, news, name, gem } = troupe, { calm } = stage, { light } = sword, delay = calm ? 60 : late, on = (at: number) => delay + at;
  const { core, land, calm: soothe, fly, home, over } = foe.beats.defeat, near = troupe.closeups?.defeat, cheered = new Set<Fighter>();
  // 玩家先歡呼，其他人一個接一個。
  const order = [troupe.lead(), ...fighters.filter(fighter => fighter !== troupe.lead())], cheer = (fighter: Fighter) => { if (!cheered.has(fighter)) { cheered.add(fighter); fighter.cheer(); } };
  let told = false;
  const win = (still: boolean) => { if (told) return; told = true; titles.win(name, calm, still); news.won(); };
  return {
    name: 'finish', bare: [0, on(over) + 300], long: on(over) + 300,
    pace: at => calm ? 1 : slowed(at),
    beats: [
      [0, () => {
        news.beaten();
        for (const fighter of fighters) if (fighter !== by) { fighter.finish(); fighter.retreat(60); }
        by?.finish(); by?.retreat(430);
        titles.last(points, calm);
        const at = [x + .4, y, z + .12] as const;
        stage.focus({ to: [x + .3, Math.max(1.3, y), z], frame: [.52, .47], by: .4, lean: -.07, seconds: .05 });
        stage.shake(1.5, .5); effects.hush(1, 420, [.52, .47], light[0]);
        // 一刀劃過整個畫面，後面跟著一刀反方向的。
        effects.add({ shape: 'cut', at, life: 520, size: .3, long: 34, angle, core: light[1], tint: light[2] });
        effects.add({ shape: 'cut', at, life: 460, size: .16, long: 60, angle, core: '#ffffff', tint: light[1] });
        effects.add({ shape: 'cut', at, life: 380, wait: 40, size: .09, long: 70, angle: angle + 1.35, core: '#ffffff', tint: light[1] });
        effects.add({ shape: 'star', at, life: 380, size: 2.2, angle: .5, core: light[2], tint: light[2] });
        effects.add({ shape: 'star', at, life: 360, size: 1.7, angle: .62, core: '#ffffff', tint: light[1] });
        blast(troupe, [x, y, z], '#ffffff', light[1], 1.1);
        foe.jolt(.7, 0, .5);
      }],
      [calm ? 60 : freeze, () => foe.defeat()],
      [calm ? 400 : crawl - 40, () => { titles.leave(); stage.focus({ to: [foe.x - .6, 2.1, foe.z], frame: [.55, .47], by: .22, seconds: .55, soft: true }); }],
      [on(core), () => {
        news.noise('core');
        blast(troupe, foe.where('core'), '#ffffff', gem.main, 1.3);
        stage.flash(.2, .16, gem.flash); stage.shake(1.2, .55); effects.hush(.55, 260, stage.screen(...foe.where('core')), gem.haze);
        if (!foe.gem) hover(troupe, fly - core);
      }],
      ...troupe.lament === undefined ? [] : [[on(troupe.lament), () => news.lament?.()] as const],
      [on(land), () => { stage.shake(.8, .4); dust(troupe, foe.x, foe.z, 13, 1.2); rattle(troupe, foe.x, foe.z, 12, 4); }],
      [on(soothe), () => { stage.phase(troupe.calmSky(), 1.1); stage.moon?.mend(1.1); troupe.clear?.(1.1); if (near) stage.focus({ to: [foe.x - .4, 2, foe.z], ...near, seconds: (fly - soothe) / 1000 - .2, soft: true }); }],
      [on(fly) - 120, () => together(troupe, .75)],
      [on(fly), () => gift(troupe, home - fly)],
      [on(home), () => {
        const [cx, cy, cz] = troupe.lead().chest;
        effects.add({ shape: 'ring', at: [cx, cy, cz + .1], life: 520, size: 1.9, angle: 1, core: '#ffffff', tint: gem.main });
        effects.under({ shape: 'rays', at: [cx, cy, cz], life: 520, size: 2.1, angle: .2, core: '#ffffff', tint: gem.rays });
        for (let i = 0; i < 22; i++) { const a = i * 2.4, fast = 2 + 2.4 * Math.abs(spread(i * 1.3)); effects.add({ shape: 'spark', at: [cx, cy, cz + .1], life: 520 + 60 * (i % 4), size: .05, long: 6, fly: [Math.cos(a) * fast, Math.sin(a) * fast + 1.6], fall: 4, drag: 2, core: '#ffffff', tint: i % 2 ? gem.main : '#ffd84a' }); }
      }],
      ...order.map((fighter, i) => [on(home) + 60 + i * 130, () => cheer(fighter)] as const),
      [on(home) + 260, () => win(false)],
      [on(home) + 420, () => confetti(troupe)],
    ],
    end(skipped) {
      if (!skipped) return;
      foe.calm(); stage.phase(troupe.calmSky(), .4); stage.moon?.mend(.4); troupe.clear?.(.4); order.forEach(cheer); together(troupe, .2); win(true);
    },
  };
}
/** 動作裡沒畫核心的首領：補一顆，從胸口彈出來停在半空。 */
function hover({ effects, foe, gem }: Troupe, ms: number) {
  const [x, y, z] = foe.where('core'), at = [x + 1.5, y - .9, z + .1] as const, t = .32, life = t * 1000;
  for (const [shape, size, core, tint, angle] of [['star', .95, gem.main, gem.shade, .4], ['star', .6, '#ffffff', gem.pale, 0], ['shard', .3, gem.face, gem.deep, .8]] as const) {
    effects.add({ shape, at, life, size, angle, fly: [-1.5 / t, .9 / t], core, tint });
    effects.add({ shape, at: [x, y, z + .1], wait: life * .8, life: (ms - life * .8) * 1.15, size, angle, spin: shape === 'star' ? .5 : 0, core, tint });
  }
}
/** 核心從巨獸那邊飛到玩家手上，畫一道弧線，後面拖著光。 */
function gift({ stage, effects, foe, lead, gem }: Troupe, ms: number) {
  const [cx, cy, cz] = lead().chest, z = cz + .15, [u, v] = stage.screen(...foe.where('core'));
  // 和玩家站在同一個深度飛，才會剛好落在手上：找出看起來在同一個位置的那一點。
  const x = stage.across(u, z), low = stage.screen(x, 0, z)[1], y = (v - low) / (stage.screen(x, 1, z)[1] - low), t = ms / 1000, fall = 9, fly = [(cx - x) / t, (cy - y) / t + fall * t / 2] as const, life = ms / .8;
  effects.under({ shape: 'star', at: [x, y, z], life, size: 1, fly, fall, angle: .4, spin: -4, core: gem.main, tint: gem.shade });
  effects.add({ shape: 'star', at: [x, y, z], life, size: .66, fly, fall, angle: 0, spin: 2, core: '#ffffff', tint: gem.pale });
  effects.add({ shape: 'shard', at: [x, y, z + .01], life, size: .3, fly, fall, angle: .8, spin: 2, core: gem.face, tint: gem.deep });
  for (let i = 0; i < 22; i++) { const s = i / 22; effects.add({ shape: 'spark', at: [x, y, z], life: life * .9, wait: 9 * i, size: .11 * (1 - s * .7), long: 6, fly: [fly[0], fly[1] + spread(i) * .6], fall, core: '#ffffff', tint: i % 3 ? gem.main : '#ffe98a' }); }
}
/** 大字出來時，兩邊噴出彩色的紙片。 */
function confetti({ effects, lead }: Troupe) {
  const colors = ['#ffd23c', '#ff5f6d', '#58d8ff', '#17c69a', '#ffffff'];
  for (let i = 0; i < 44; i++) { const side = i % 2 ? 1 : -1, s = Math.abs(spread(i * 1.7)); effects.add({ shape: 'shard', at: [lead().x + 1.4 + side * 5.2, .6, 1.6], life: 1500 + 500 * s, wait: i * 9, size: .06 + .05 * s, fly: [-side * (2 + 5 * s), 7.5 + 4 * Math.abs(spread(i * 2.9))], fall: 7, drag: .9, angle: i, spin: 9 * spread(i), core: colors[i % 5]!, tint: colors[i % 5]! }); }
}
