import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blink, blinkMs, breathe, fadeMs, Figure, frame, turnMs } from '../../src/game/portrait/figure';
import { people } from '../../src/game/portrait/load';
import type { PortraitLayout } from '../../src/game/portrait/types';

const cast = [...people.values()].map(person => ({ id: person.id, person, layout: JSON.parse(readFileSync(`src/assets/portraits/${person.id}/layout.json`, 'utf8')) as PortraitLayout }));
/** 一個點在一段時間裡離原位多遠。 */
function travel(figure: Figure, x: number, y: number, ms = 9000, part?: string) {
  const joint = figure.joint(x, y, part), out = { x: 0, y: 0 }, xs: number[] = [], ys: number[] = [];
  for (let t = 0; t < ms; t += 50) { figure.advance(50); figure.place(joint, out); xs.push(out.x - x); ys.push(out.y - y); }
  return { x: Math.max(...xs) - Math.min(...xs), y: Math.max(...ys) - Math.min(...ys), ys };
}

describe.each(cast)('立繪 $id', ({ person, layout }) => {
  it('呼吸：肩膀起伏，腰部以下不動，不是整張圖上下平移', () => {
    const shoulder = travel(new Figure(person), person.chest[0], person.shoulder).y, belly = travel(new Figure(person), person.middle, person.waist + 60).y;
    expect(shoulder).toBeGreaterThan(6); expect(shoulder).toBeLessThan(20);
    expect(belly).toBeLessThan(.5);
  });
  it('頭比肩膀晚跟上', () => {
    const peak = (y: number) => { const { ys } = travel(new Figure(person), person.neck[0], y, person.breath * 1000); return ys.indexOf(Math.min(...ys)); };
    expect(peak(person.chin - 60)).toBeGreaterThan(peak(person.shoulder));
  });
  it('頭髮和布的末端比根部擺得多，也比較晚到', () => {
    for (const strand of person.strands) {
      const root = strand.path[0]!, tip = strand.path.at(-1)!, sway = (spot: readonly [number, number]) => { const one = travel(new Figure(person), spot[0], spot[1], 9000, strand.part); return Math.hypot(one.x, one.y); };
      expect(sway(tip), JSON.stringify(tip)).toBeGreaterThan(sway([root[0] + (tip[0] - root[0]) * .02, root[1] + (tip[1] - root[1]) * .02]) + strand.swing * .4);
    }
  });
  it('換表情的格子在頭上，零件都有寫怎麼晃', () => {
    const [x, y, w, h] = layout.face.box;
    expect(y).toBeGreaterThan(person.top); expect(y + h).toBeLessThan(person.shoulder);
    expect(layout.face.split).toBeGreaterThan(x); expect(layout.face.split).toBeLessThan(x + w);
    expect(person.strands.map(({ part }) => part).filter(Boolean).sort()).toEqual(layout.parts.map(({ id }) => id).sort());
  });
  it.each([[844, 390, 1], [1280, 720, 1.5166], [667, 375, 1], [1024, 768, 1.2133], [1920, 1080, 2.27]])('%i×%i 頭頂在畫面裡，下緣藏在對話框後面', (width, height, unit) => {
    const floor = height - 110 * unit, { scale, y } = frame(person, 'left', { width, height, unit, floor }, layout.art), at = (art: number) => y + art * scale;
    expect(at(person.top)).toBeGreaterThanOrEqual(0);
    expect(at(person.chin)).toBeLessThan(floor - 20 * unit);
    // 起伏和放大都算進去也不露出來。
    expect(at(layout.art[1] - 40)).toBeGreaterThan(floor + 24 * unit);
  });
});

describe('眨眼', () => {
  const { person } = cast[0]!;
  it('閉上比睜開快，約四分之一秒內完成', () => {
    const shut = [...Array(blinkMs).keys()].findIndex(ms => blink(ms) >= 1), open = [...Array(blinkMs + 1).keys()].filter(ms => blink(ms) >= 1).at(-1)!;
    expect(shut).toBeLessThan(blinkMs - open); expect(blinkMs).toBeLessThan(260);
    expect([blink(-1), blink(0), blink(blinkMs)]).toEqual([0, 0, 0]);
  });
  it('間隔不固定，兩個人不會一起眨', () => {
    const times = (seed: number) => { const figure = new Figure(person, { seed }), all: number[] = []; let was = 0; for (let t = 0; t < 60_000; t += 10) { figure.advance(10); if (figure.shut > 0 && !was) all.push(t); was = figure.shut; } return all; };
    const one = times(1), two = times(2), gaps = one.slice(1).map((t, i) => t - one[i]!);
    expect(one.length).toBeGreaterThan(9); expect(one.length).toBeLessThan(34);
    expect(new Set(gaps.map(gap => Math.round(gap / 200))).size).toBeGreaterThan(4);
    expect(one).not.toEqual(two);
  });
});

describe('表情與明暗', () => {
  const { person } = cast[0]!;
  it('表情很短地淡過去，換到一半又換也不會跳回最早的表情', () => {
    const figure = new Figure(person);
    figure.feel('angry'); figure.advance(fadeMs * .5);
    expect(figure.faces).toMatchObject({ from: 'normal', to: 'angry' });
    expect(figure.faces.mix).toBeGreaterThan(.2); expect(figure.faces.mix).toBeLessThan(.8);
    figure.advance(fadeMs * .3); figure.feel('sad');
    expect(figure.faces).toMatchObject({ from: 'angry', to: 'sad' });
    figure.advance(fadeMs);
    expect(figure.faces.mix).toBe(1);
  });
  it('說話的人慢慢變亮，換人說就暗下來', () => {
    const figure = new Figure(person);
    figure.speak(true); figure.advance(turnMs / 2);
    expect(figure.light).toBeCloseTo(.5, 1);
    figure.advance(turnMs); expect(figure.light).toBe(1);
    figure.speak(false); figure.advance(turnMs); expect(figure.light).toBe(0);
  });
  it('減少動態時不動也不眨眼，表情照換', () => {
    const figure = new Figure(person, { calm: true });
    expect(travel(figure, person.chest[0], person.shoulder)).toMatchObject({ x: 0, y: 0 });
    for (let t = 0; t < 12_000; t += 50) { figure.advance(50); expect(figure.shut).toBe(0); }
    figure.feel('happy'); expect(figure.mood).toBe('happy');
  });
  it('一次呼吸：從吐完開始，吸到頂再吐掉', () => expect([breathe(0), breathe(.42), breathe(.97)]).toEqual([0, 1, 0]));
});
