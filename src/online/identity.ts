// 玩家身分：ID 的長度規則、隨機動物名、12 種顏色、同名編號。純資料，不碰畫面。

export const maxNameWidth = 16;
export const fallbackName = '冒險者';

export const animalNames = [
  '小熊', '小狐', '小鹿', '小貓', '小狗', '小兔', '貓熊', '企鵝', '海獺', '刺蝟',
  '松鼠', '水豚', '貓頭鷹', '小象', '海豚', '狐獴', '羊駝', '柴犬', '雪豹', '小鯨',
];

// 順序就是顏色編號：前六種是純色，後六種是金屬漸層。
export const colorNames = ['紅', '藍', '綠', '黃', '紫', '棕', '金紅', '金藍', '金綠', '金黃', '金粉紫', '金棕'];

export const randomName = (random: () => number = Math.random) =>
  animalNames[Math.min(animalNames.length - 1, Math.floor(random() * animalNames.length))];

// 全形（中日韓文字、全形符號、表情符號）算 2，半形與半形片假名算 1。
function charWidth(codePoint: number) {
  if (codePoint >= 0xFF61 && codePoint <= 0xFF9F) return 1;
  const wide = codePoint > 0xFFFF
    || (codePoint >= 0x2600 && codePoint <= 0x27BF) || codePoint === 0x2B50 || codePoint === 0x2B55
    || (codePoint >= 0x1100 && codePoint <= 0x115F)
    || (codePoint >= 0x2E80 && codePoint <= 0xA4CF)
    || (codePoint >= 0xAC00 && codePoint <= 0xD7A3)
    || (codePoint >= 0xF900 && codePoint <= 0xFAFF)
    || (codePoint >= 0xFE30 && codePoint <= 0xFE6F)
    || (codePoint >= 0xFF00 && codePoint <= 0xFF60)
    || (codePoint >= 0xFFE0 && codePoint <= 0xFFE6);
  return wide ? 2 : 1;
}

export const nameWidth = (name: string) =>
  Array.from(name).reduce((sum, char) => sum + charWidth(char.codePointAt(0)!), 0);

// 控制字元、零寬與雙向控制字元、異體選擇符看不見，留著就能冒用別人的名字。
const invisible = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Variation_Selector}]/gu;

// 以整個字為單位截斷，不會把全形字或代理對切成一半。
export function clampName(name: string, max = maxNameWidth) {
  let width = 0, result = '';
  for (const char of name.replace(invisible, '').trim()) {
    width += charWidth(char.codePointAt(0)!);
    if (width > max) break;
    result += char;
  }
  return result;
}

export const maxChatWidth = 100;
export const maxChatLines = 50;
export const clampText = (text: string) => clampName(text, maxChatWidth);

// 同名的人依進房順序加 2P、3P、4P，最前面的不加。
export function displayNames(members: { id: number; name: string }[]) {
  const seen = new Map<string, number>();
  return members.map(({ id, name }) => {
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return { id, name, suffix: count > 1 ? count + 'P' : '' };
  });
}

/** 戰鬥畫面每一席要顯示的玩家：完整 ID（含同名編號）、顏色，以及是否由 AI 代理。 */
export type SeatTag = { name: string; color: number; ai: boolean };
export const seatTags = (members: { id: number; name: string; color: number; away: boolean; proxy: boolean }[]): SeatTag[] => {
  const labels = displayNames(members);
  return members.map((m, i) => ({ name: m.name + labels[i]!.suffix, color: m.color, ai: m.away && m.proxy }));
};
