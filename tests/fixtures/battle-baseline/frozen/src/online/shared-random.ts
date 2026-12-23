// 連線戰鬥的共同亂數：每個人用房主給的種子重現同一副牌與同一串技能抽選。
// 發牌與技能各用一條序列，與單機的 deal（發牌）與 Math.random（技能）互相對應。
const normalColors = 4;

function stream(start: number) {
  let cursor = start >>> 0;
  return () => {
    cursor = (cursor + 0x6D2B79F5) >>> 0;
    let value = Math.imul(cursor ^ (cursor >>> 15), cursor | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return (value ^ (value >>> 14)) >>> 0;
  };
}

/** 某一波的亂數。同一個種子與波數，永遠給出同樣的牌與抽選，重試這一波也從頭重現。 */
export function waveStreams(seed: number, wave: number) {
  const base = (seed ^ Math.imul(wave + 1, 0x9E3779B1)) >>> 0;
  const cards = stream(base ^ 0x9E3779B9);
  const skills = stream(base ^ 0x85EBCA6B);
  return {
    draw: (size: number) => Array.from({ length: size }, () => cards() % normalColors),
    random: () => skills() / 0x100000000,
  };
}
