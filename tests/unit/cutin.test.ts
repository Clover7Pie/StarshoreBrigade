import { existsSync, readFileSync, statSync } from 'node:fs';
import { Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { swords as blades } from '../../src/hunt/rules';
import { Cutin, cutinSwords, loadCutin, performers } from '../../src/game/battle/cutin';
import { sparks } from '../../src/game/battle/cutin/cutin';
import { beatAt, calmSeconds, cue, hiltOf, onBlade, onScreen, spin, tugAt } from '../../src/game/battle/cutin/motion';
import type { BladeLayout, FigureLayout, Performer, Spot } from '../../src/game/battle/cutin/types';
import { ResourceScope } from '../../src/game/stage/resources';

const read = <T>(id: string) => JSON.parse(readFileSync(`src/assets/cutins/${id}/layout.json`, 'utf8')) as T;
const kilobytes = (id: string, size: string) => statSync(`src/assets/cutins/${id}/${size}.webp`).size / 1024;
const swords = Object.keys(blades), cast = [...performers.values()].map(who => ({ id: who.id, who, layout: read<FigureLayout>(who.id) }));
const screens = [[844, 390], [1280, 720], [667, 375], [1024, 768], [932, 430]] as const;
const times = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / .01) + 1 }, (_, i) => from + i * .01);
/** 劍身上某一點現在在畫面哪裡。 */
const edge = (who: Performer, layout: FigureLayout, blade: BladeLayout, t: number, aspect: number, u: number, y = blade.axis): Spot => {
  const beat = beatAt(who, t, aspect);
  return onScreen(spin(onBlade(hiltOf(layout.grip, blade), blade, u, y, beat.push), who.pivot, beat.swing), beat.look);
};

describe('演出的節奏', () => {
  it('總長 1.3～1.6 秒：蓄力、停一瞬、出手、亮劍', () => {
    expect(cue.end).toBeGreaterThanOrEqual(1.3); expect(cue.end).toBeLessThanOrEqual(1.6);
    expect(cue.strike - cue.wake, '睜眼到出手之間要停一瞬').toBeGreaterThanOrEqual(.08);
    expect(cue.again - cue.land, '看清楚整把劍的時間').toBeGreaterThanOrEqual(.5);
  });
  it.each(cast)('$id 蓄力時閉眼，出手前睜開', ({ who }) => {
    expect(beatAt(who, .2, 2).shut).toBe(true); expect(beatAt(who, cue.strike, 2).shut).toBe(false);
  });
  it.each(cast)('$id 停住的那一瞬鏡頭和劍都不動', ({ who }) => {
    const a = beatAt(who, cue.wake + .06, 2), b = beatAt(who, cue.strike - .01, 2);
    expect(Math.hypot(a.look[0] - b.look[0], a.look[1] - b.look[1])).toBeLessThan(4); expect(Math.abs(a.push - b.push)).toBeLessThan(1);
  });
  it.each(cast)('$id 出手往前刺，收尾刺得更深', ({ who }) => {
    expect(beatAt(who, cue.land - .03, 2).push).toBeGreaterThan(beatAt(who, cue.strike, 2).push + 100);
    expect(beatAt(who, cue.white, 2).push).toBeGreaterThan(who.thrust * 2);
  });
  it.each(cast)('$id 減少動態：0.6 秒靜態定格，沒有閃光、晃動和模糊', ({ who }) => {
    expect(calmSeconds).toBeCloseTo(.6);
    const frames = times(.1, calmSeconds - .1).map(t => beatAt(who, t, 2, true));
    for (const beat of frames) { expect(beat).toEqual(frames[0]); expect([beat.flash, beat.white, beat.eye, beat.star, beat.lift, beat.push]).toEqual([0, 0, 0, 0, 0, 0]); expect(beat.blur).toBe(1); }
  });
});

describe.each(cast)('$id 的構圖', ({ who, layout }) => {
  it.each(screens)('%i×%i 圖的下緣從頭到尾不露出來', (w, h) => {
    for (const t of times(0, cue.end)) {
      const { look } = beatAt(who, t, w / h), y = onScreen([look[0], layout.canvas[1]], look)[1], slope = Math.tan(Math.abs(look[3])) * w / h / 2;
      // 蓄力時的鏡頭離下緣很遠；算最靠上的那個角。
      expect(y + slope, `${t.toFixed(2)} 秒`).toBeLessThanOrEqual(-.5 + .02);
    }
  });
  it.each(screens)('%i×%i 亮劍時，十一把劍從劍尖到護手都在畫面裡，臉也在', (w, h) => {
    for (const id of swords) for (const t of [.8, .95, 1.1]) {
      const blade = read<BladeLayout>('sword-' + id);
      for (const u of [blade.tip[0], blade.edge]) {
        const [x, y] = edge(who, layout, blade, t, w / h, u, u === blade.tip[0] ? blade.tip[1] : blade.axis);
        expect(Math.abs(x), `${id} ${t} 秒 x`).toBeLessThan(w / h / 2); expect(Math.abs(y), `${id} ${t} 秒 y`).toBeLessThan(.5);
      }
    }
    const [x, y, wide, tall] = layout.face.box, { look } = beatAt(who, 1, w / h);
    for (const spot of [[x, y], [x + wide, y + tall]] as const) { const [sx, sy] = onScreen(spot, look); expect(Math.abs(sx)).toBeLessThan(w / h / 2); expect(Math.abs(sy)).toBeLessThan(.5); }
  });
  it('劍是正常長度，不是玩具：劍身在圖上比頭高兩倍以上，劍尖一端比護手一端放得更大', () => {
    for (const id of swords) {
      const blade = read<BladeLayout>('sword-' + id), hilt = hiltOf(layout.grip, blade), a = onBlade(hilt, blade, blade.edge, blade.axis, 0), b = onBlade(hilt, blade, blade.tip[0], blade.axis, 0);
      expect(Math.hypot(a[0] - b[0], a[1] - b[1]), id).toBeGreaterThan(layout.face.box[3] * 2.8);
      const thick = (u: number) => { const p = onBlade(hilt, blade, u, blade.axis - 20, 0), q = onBlade(hilt, blade, u, blade.axis + 20, 0); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
      expect(thick(blade.tip[0]), id).toBeGreaterThan(thick(blade.edge) * 1.5);
    }
  });
  it('收尾的光沿著劍走，不經過臉', () => {
    const blade = read<BladeLayout>('sword-basic'), [x, y, w, h] = layout.face.box;
    for (const t of times(cue.again, cue.white)) {
      const a = edge(who, layout, blade, t, 2, blade.edge), b = edge(who, layout, blade, t, 2, blade.edge + 400), long = Math.hypot(b[0] - a[0], b[1] - a[1]), { look } = beatAt(who, t, 2);
      for (const spot of [[x, y + h], [x + w / 2, y + h], [x + w, y + h], [x, y]] as const) {
        const [px, py] = onScreen(spot, look), along = ((px - a[0]) * (b[0] - a[0]) + (py - a[1]) * (b[1] - a[1])) / long, off = Math.abs((px - a[0]) * (b[1] - a[1]) - (py - a[1]) * (b[0] - a[0])) / long;
        expect(along < -.05 || off > .2, `${t.toFixed(2)} 秒`).toBe(true);
      }
    }
  });
  it('頭髮和布連續地彎，不會在兩束交界扯出裂口', () => {
    const [x, y, w, h] = layout.box;
    for (let py = y; py < y + h; py += 11) for (let px = x; px < x + w; px += 11) {
      const a = tugAt(who.wisps, px, py), b = tugAt(who.wisps, px + 2, py);
      expect(Math.abs(a.rise - b.rise), `${px}, ${py}`).toBeLessThan(9);
    }
    const tip = who.wisps[0]!.path.at(-1)!, root = who.wisps[0]!.path[0]!;
    expect(tugAt(who.wisps, ...tip).rise).toBeGreaterThan(20); expect(tugAt(who.wisps, ...root).rise).toBeLessThan(3);
  });
});

describe('素材', () => {
  it('十一把劍都有平面圖和飛散的東西', () => {
    expect(swords).toHaveLength(11);
    expect([...cutinSwords()].sort()).toEqual([...swords].sort()); expect(Object.keys(sparks).sort()).toEqual([...swords].sort());
  });
  it('千鳥、焰華和夜月都有', () => expect([...performers.keys()].sort()).toEqual(['chidori', 'homura', 'yozuki']));
  it.each(cast)('$id 手機新增不超過 0.7 MB', ({ id }) => { expect(kilobytes(id, 'small')).toBeLessThan(700); });
  it.each(swords)('%s 手機不超過 60 KB', id => { expect(kilobytes('sword-' + id, 'small')).toBeLessThan(60); });
  it.each([...cast.map(({ id }) => `art/characters/${id}/cutin/cutin.json`), 'art/characters/chidori/cutin/make.mjs', 'art/characters/chidori/cutin/align.mjs'])('%s 沒有寫死這台電腦的路徑', file => {
    expect(existsSync(file)).toBe(true); expect(readFileSync(file, 'utf8')).not.toMatch(/[A-Za-z]:[\\/](?!\/)/);
  });
});

describe('播放', () => {
  const make = (calm = false) => {
    const { who, layout } = cast[0]!;
    return new Cutin(who, layout, new Texture(), { id: 'basic', layout: read<BladeLayout>('sword-basic'), map: new Texture(), glow: '#35d9ff' }, calm);
  };
  /** 演一次，記下結束了幾次、怎麼結束。 */
  const run = (cutin: Cutin) => { const endings: string[] = []; void cutin.play({ title: '' }).then(how => endings.push(how)); return endings; };
  const settle = () => new Promise(done => setTimeout(done));

  it('外面推進時間，播完只結束一次', async () => {
    const cutin = make(), endings = run(cutin);
    for (let ms = 0; ms < 1400; ms += 20) cutin.advance(20);
    await settle(); expect(endings).toEqual([]); expect(cutin.playing).toBe(true);
    for (let i = 0; i < 20; i++) cutin.advance(20);
    cutin.skip(); cutin.dispose();
    await settle(); expect(endings).toEqual(['done']); expect(cutin.playing).toBe(false);
  });
  it('點一下就跳過，之後再推進也不會再結束一次', async () => {
    const cutin = make(), endings = run(cutin);
    cutin.advance(300); cutin.skip(); cutin.skip(); cutin.advance(5000);
    await settle(); expect(endings).toEqual(['skipped']);
  });
  it('畫面離開時收掉：回報 left，從場景拿掉，再叫也不會卡住', async () => {
    const cutin = make(), endings = run(cutin);
    cutin.dispose(); cutin.dispose();
    await settle(); expect(endings).toEqual(['left']); expect(cutin.root.parent).toBeNull();
    await expect(cutin.play({ title: '' })).resolves.toBe('left');
  });
  it('同一張可以再演一次', async () => {
    const cutin = make(), first = run(cutin);
    cutin.advance(2000); await settle();
    const second = run(cutin); cutin.advance(100); await settle();
    expect(first).toEqual(['done']); expect(second).toEqual([]);
    cutin.advance(2000); await settle(); expect(second).toEqual(['done']);
  });
  it('減少動態只停 0.6 秒', async () => {
    const cutin = make(true), endings = run(cutin);
    cutin.advance(590); await settle(); expect(endings).toEqual([]);
    cutin.advance(20); await settle(); expect(endings).toEqual(['done']);
  });
  it.each(['yukino', '沒有這個人'])('%s 沒有特寫，回傳 null', async id => {
    await expect(loadCutin(new ResourceScope(null as never, 'full'), id, { sword: 'basic' })).resolves.toBeNull();
  });
});
