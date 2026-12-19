import { describe, expect, it } from 'vitest';
import { waveStreams } from '../../src/online/shared-random';

describe('連線戰鬥的共同亂數', () => {
  it('同一個種子與波數，每個人抽到同樣的牌與技能抽選', () => {
    const a = waveStreams(123456, 1), b = waveStreams(123456, 1);
    expect(a.draw(40)).toEqual(b.draw(40));
    expect([a.random(), a.random(), a.random()]).toEqual([b.random(), b.random(), b.random()]);
  });

  it('不同種子或不同波數給出不同的牌', () => {
    const base = waveStreams(123456, 1).draw(40);
    expect(waveStreams(123457, 1).draw(40)).not.toEqual(base);
    expect(waveStreams(123456, 2).draw(40)).not.toEqual(base);
  });

  it('牌只會是四種普通顏色，抽選落在 0 到 1 之間', () => {
    const { draw, random } = waveStreams(7, 3);
    expect(draw(500).every(color => Number.isInteger(color) && color >= 0 && color <= 3)).toBe(true);
    for (let i = 0; i < 200; i++) {
      const value = random();
      expect(value >= 0 && value < 1).toBe(true);
    }
  });

  it('發牌與技能是兩條獨立的序列，多發一張牌不改變技能抽選', () => {
    const a = waveStreams(99, 1), b = waveStreams(99, 1);
    a.draw(10);
    expect(a.random()).toBe(b.random());
  });
});
