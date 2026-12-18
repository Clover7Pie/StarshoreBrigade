import { describe, expect, it } from 'vitest';
import { animalNames, clampName, colorNames, displayNames, nameWidth, randomName } from '../../src/online/identity';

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
