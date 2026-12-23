// 發牌與技能各有一條亂數序列，正式瀏覽器可安裝同樣的測試資料。
export function simulationRandom(seed) {
  function stream(start) {
    let cursor = start >>> 0;
    return () => {
      cursor = (cursor + 0x6D2B79F5) >>> 0;
      let value = Math.imul(cursor ^ (cursor >>> 15), cursor | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return (value ^ (value >>> 14)) >>> 0;
    };
  }
  const cards = stream(seed ^ 0x9E3779B9);
  const skills = stream(seed ^ 0x85EBCA6B);
  return {
    random: () => skills() / 0x100000000,
    getRandomValues(array) {
      for (let i = 0; i < array.length; i++) array[i] = cards();
      return array;
    },
  };
}
