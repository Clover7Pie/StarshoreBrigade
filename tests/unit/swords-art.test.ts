// 十一把劍的成品檢查。雲端沒有 ImageMagick，剪影用 swords.mjs 從成品透明度取樣好的黑白格比對。
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bossIds, bosses } from '../../src/hunt/roster';
import type { SwordArt } from '../../src/game/puppet/types';

type File = { file: string; width: number; height: number };
type Entry = { id: string; files: Record<'full' | 'small' | 'large' | 'icon', File>; sword: SwordArt };
const json = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8'));
const ids = readdirSync('src/assets/swords').sort();
const entries = new Map(ids.map(id => [id, json<Entry>(`src/assets/swords/${id}/asset.json`)]));
const shapes = json<Record<string, { sha: string; bits: string }>>('art/swords/silhouettes.json');
const names: Record<string, string> = { basic: '星岸旅劍', ...Object.fromEntries(bossIds.map(id => [id, bosses[id].blade])) };

/** WebP 的寬高：讀檔頭就好，不用解碼。 */
function size(file: string): [number, number] {
  const data = readFileSync(file), kind = data.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  if (kind === 'VP8L') { const bits = data.readUInt32LE(21); return [(bits & 0x3fff) + 1, (bits >> 14 & 0x3fff) + 1]; }
  return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
}
/** 兩個剪影的交集除以聯集：1 是一模一樣。 */
function overlap(a: string, b: string) {
  const x = Buffer.from(a, 'base64'), y = Buffer.from(b, 'base64');
  let both = 0, either = 0;
  for (let i = 0; i < x.length; i++) for (let bit = 1; bit < 256; bit <<= 1) { const p = x[i]! & bit, q = y[i]! & bit; if (p && q) both++; if (p || q) either++; }
  return both / either;
}
/** 色碼轉 CIELAB，距離才接近眼睛看到的差別。 */
function lab(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92) as [number, number, number];
  const f = (t: number) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)] as const;
}
const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b] as const));

describe('十一把劍', () => {
  it('基本劍加十隻首領，一把不多一把不少', () => {
    expect(ids).toEqual(['basic', ...bossIds].sort());
    expect(readdirSync('art/swords').filter(id => existsSync(`art/swords/${id}/sword.json`)).sort()).toEqual(ids);
    expect(ids).toHaveLength(11);
  });
  it('名稱和首領資料的劍名一致', () => {
    for (const [id, { id: own, sword }] of entries) { expect(own).toBe(`swords/${id}`); expect(sword.name, id).toBe(names[id]); }
  });
  it('每把都有手持圖、工坊大圖和小圖示，尺寸夠', () => {
    for (const [id, { files }] of entries) {
      for (const key of ['full', 'small', 'large', 'icon'] as const) {
        expect(files[key], `${id} 沒有 ${key}`).toBeDefined();
        const path = `src/assets/swords/${id}/${files[key].file}`;
        expect(existsSync(path), path).toBe(true);
        expect(size(path), path).toEqual([files[key].width, files[key].height]);
      }
      expect(Math.max(files.large.width, files.large.height), id).toBeGreaterThanOrEqual(1100);
      expect([files.icon.width, files.icon.height], id).toEqual([128, 128]);
    }
  });
  it('剪影是從現在的成品圖做的', () => {
    for (const id of ids) expect(shapes[id]?.sha, `${id} 改過圖要重跑 swords.mjs`).toBe(createHash('sha256').update(readFileSync(`src/assets/swords/${id}/full.webp`)).digest('hex'));
  });
  // 上限 0.82 的訂法：剪影都以握點和劍長對齊，柄和一段直劍身本來就重疊。
  // 使用者已認可的星岸旅劍和蝕日劍（護手不同、劍身都是直的）量到 0.79，是十一把裡最像的一對；同一把劍是 1。
  it('任兩把只看黑色剪影都分得出來', () => {
    for (const [a, b] of pairs) expect(overlap(shapes[a]!.bits, shapes[b]!.bits), `${a} 和 ${b}`).toBeLessThan(.82);
  });
  // ΔE 20 以上一眼看得出是兩種顏色。
  it('任兩把的光色分得開', () => {
    for (const [a, b] of pairs) {
      const [p, q] = [a, b].map(id => lab(entries.get(id)!.sword.glow)) as [ReturnType<typeof lab>, ReturnType<typeof lab>];
      expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), `${a} 和 ${b}`).toBeGreaterThan(20);
    }
  });
  it('全部加起來在 1.5 MB 內', () => {
    const bytes = ids.flatMap(id => readdirSync(`src/assets/swords/${id}`).map(file => readFileSync(`src/assets/swords/${id}/${file}`).length)).reduce((a, b) => a + b, 0);
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
  });
});
