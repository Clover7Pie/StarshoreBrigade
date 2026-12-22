import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { animalNames, clampName, colorNames, displayNames, nameWidth, randomName, seatTags } from '../../src/online/identity';

describe('ID 的字元寬度', () => {
  it('半形算 1，全形算 2', () => {
    expect(nameWidth('abc')).toBe(3);
    expect(nameWidth('小熊')).toBe(4);
    expect(nameWidth('Ａ')).toBe(2);
    expect(nameWidth('かな')).toBe(4);
    expect(nameWidth('ｱ')).toBe(1);
  });

  it('超過 16 時依寬度截斷，不會把一個全形字切成一半', () => {
    expect(clampName('a'.repeat(20))).toBe('a'.repeat(16));
    expect(clampName('小熊'.repeat(5))).toBe('小熊'.repeat(4));
    expect(clampName('a' + '小'.repeat(10))).toBe('a' + '小'.repeat(7));
  });

  it('前後空白不算，剛好 16 不截斷', () => {
    expect(clampName('  小狐  ')).toBe('小狐');
    expect(clampName('小'.repeat(8))).toBe('小'.repeat(8));
  });

  it('不會把代理對（例如表情符號）切成亂碼', () => {
    const result = clampName('a'.repeat(15) + '😀');
    expect(result).toBe('a'.repeat(15));
  });
});

describe('隨機動物名與顏色', () => {
  it('隨機名字取自動物名單，且符合長度限制', () => {
    for (const roll of [0, 0.3, 0.999]) {
      const name = randomName(() => roll);
      expect(animalNames).toContain(name);
      expect(nameWidth(name)).toBeLessThanOrEqual(16);
    }
  });

  it('共 12 種顏色，名稱不重複', () => {
    expect(colorNames).toEqual(['紅', '藍', '綠', '黃', '紫', '棕', '金紅', '金藍', '金綠', '金黃', '金粉紫', '金棕']);
  });
});

describe('同名編號', () => {
  const list = (...names: string[]) => displayNames(names.map((name, i) => ({ id: i + 1, name })));
  it('最前面的不加編號，之後依進房順序加 2P、3P、4P', () => {
    expect(list('小熊', '小熊', '小狐', '小熊')).toEqual([
      { id: 1, name: '小熊', suffix: '' }, { id: 2, name: '小熊', suffix: '2P' },
      { id: 3, name: '小狐', suffix: '' }, { id: 4, name: '小熊', suffix: '3P' },
    ]);
  });
  it('名字不同就都不加', () => {
    expect(list('甲', '乙').map(row => row.suffix)).toEqual(['', '']);
  });
});

describe('看不見的字元', () => {
  it('零寬、控制與雙向控制字元會被移除，不能用來冒用別人的名字', () => {
    expect(clampName('小熊\u200b')).toBe('小熊');
    expect(clampName('小\u200d熊\u202e')).toBe('小熊');
    expect(clampName('\u2060\u0007')).toBe('');
    expect(clampName('小熊\ufe0f')).toBe('小熊');
  });
  it('常見的符號表情算全形', () => {
    expect(nameWidth('⭐')).toBe(2);
    expect(nameWidth('❤')).toBe(2);
  });
});

describe('戰鬥畫面的席位標籤', () => {
  const seat = (id: number, name: string, more = {}) => ({ id, name, color: id, away: false, proxy: false, ...more });
  it('帶完整 ID、同名編號與顏色，順序與席位相同', () => {
    expect(seatTags([seat(1, '小熊'), seat(4, '星岸最強破魔師王'), seat(5, '小熊')])).toEqual([
      { name: '小熊', color: 1, ai: false }, { name: '星岸最強破魔師王', color: 4, ai: false }, { name: '小熊2P', color: 5, ai: false },
    ]);
  });
  it('斷線且由 AI 代理才標 AI，單純斷線不標', () => {
    expect(seatTags([seat(1, '甲', { away: true }), seat(2, '乙', { away: true, proxy: true })]).map(tag => tag.ai)).toEqual([false, true]);
  });
});

describe('玩家顏色在深色底上讀得到', () => {
  const css = readFileSync('src/online/colors.css', 'utf8');
  const light = (hex: string) => {
    const full = hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) => {
    const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
    return (high! + 0.05) / (low! + 0.05);
  };
  it.each(colorNames.map((name, i) => [name, i] as const))('%s', (_, i) => {
    const rule = css.match(new RegExp(`\\.c${i}\\{--c:(.+?);--on:(#\\w+);--bright:(#\\w+)\\}`));
    expect(rule).not.toBeNull();
    const [, plate, on, bright] = rule!;
    expect(contrast(bright!, '#112b44')).toBeGreaterThan(6);
    // 純色名牌直接比對；漸層名牌靠深色描邊，數值比不出來，不在這裡檢查。
    if (plate!.startsWith('#')) expect(contrast(plate!, on!)).toBeGreaterThan(4.4);
  });
});
