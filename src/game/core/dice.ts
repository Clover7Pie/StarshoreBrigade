import { waveStreams } from '../../online/shared-random';

export type DiceCount = { cards: number; skills: number };

/**
 * 整場討伐的亂數。發牌與技能各一條序列，從種子開始一路用到打完。
 * 只記用掉幾個，還原時從頭數到同一個位置。
 * wave 給連線用：每一波（0 是開場的首領牌陣）各起一組。預設 -1 讓共用亂數直接以種子為起點，不另寫一份產生器。
 */
export function createDice(seed: number, used: DiceCount = { cards: 0, skills: 0 }, wave = -1) {
  const streams = waveStreams(seed, wave);
  const count = { cards: 0, skills: 0 };
  const dice = {
    draw(size: number) {
      count.cards += size;
      return streams.draw(size);
    },
    random() {
      count.skills++;
      return streams.random();
    },
    used: (): DiceCount => ({ ...count }),
  };
  dice.draw(used.cards);
  while (count.skills < used.skills) dice.random();
  return dice;
}
