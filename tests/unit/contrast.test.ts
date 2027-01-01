import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 文字和底色的對比，只讀 CSS 計算，不開瀏覽器。一般字 4.5，大字（粗體 18.66px 以上，介面的字都是粗體）3。
// 每條有寫字色的規則：自己有底色就比自己的，有描邊就比描邊，都沒有時深色字比帆布牌、淺色字比琺瑯牌，漸層比最差的那一段。
// 底色在別的元素上、算出來不準的，在 elsewhere 寫明實際的底色。

const tokens = new Map([...readFileSync('art/ui/tokens.css', 'utf8').matchAll(/(--[\w-]+):\s*(#[0-9a-f]{3,8})/gi)].map(([, name, color]) => [name!, color!]));
const sail = ['--sail', '--sail-lo'], enamel = ['--enamel', '--enamel-lo'];

/** 「檔案 選擇器」→ 實際的底色，或不檢查的原因。 */
const elsewhere: Readonly<Record<string, readonly string[] | string>> = {
  'formation .fm-element': '圓徽裡只有圖示，沒有字',
  'formation .fm-dress': ['--enamel-lo', '--go-lo'], // 字在卡片下緣的色條上
  'formation .fm-size button[aria-disabled=true]': ['#4b5273', '#2b304f'],
  'forge .forge-rail .s-locked span': ['#2e3150', '#171931'],
  'room #saveState.error': ['--ink'], // 描邊字
  'room .rm-tag .state': ['--enamel-lo', '--ink'],
  'battle .gate.past b': ['--ink'],
  'battle .foe-deck': ['--ink'], // 數字是描邊字
  'battle .aid-slot[data-mode=used] .name': ['--ink'],
  'battle .acts [data-look=off] .name': ['--ink'],
  'online .crewmates .away .doing, .crewmates .down .doing': ['--ink'],
};
/** 已知不夠、還沒改的。改好一條就從這裡拿掉一條。 */
const waiting = new Set<string>([]);

const channels = (color: string) => { const raw = color.slice(1), full = raw.length <= 4 ? [...raw].map(digit => digit + digit).join('') : raw; return [0, 2, 4].map(at => parseInt(full.slice(at, at + 2), 16) / 255); };
const light = (color: string) => { const [r, g, b] = channels(color).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4); return .2126 * r! + .7152 * g! + .0722 * b!; };
function contrast(a: string, b: string) { const [high, low] = [light(a), light(b)].sort((x, y) => y - x); return (high! + .05) / (low! + .05); }
/** 半透明的疊色不算，只看實心的底。 */
const colorsIn = (value: string) => [...value.matchAll(/var\((--[\w-]+)|#[0-9a-f]{3,8}\b/gi)].flatMap(([all, name]) => { const color = name ? tokens.get(name) : all; return color && (color.length === 4 || color.length === 7) ? [color] : []; });

interface Rule { readonly name: string; readonly body: string }
function rulesOf(name: string, source: string): Rule[] {
  const plain = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  return [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ name: `${name} ${selector!.trim().replace(/\s+/g, ' ')}`, body: body! }));
}
const sizes: Readonly<Record<string, number>> = { label: 12, body: 14, button: 16, title: 20, shout: 34 };
/** 一條規則的對比夠不夠。沒有字色的是 null。 */
function check({ name, body }: Rule) {
  const own = (property: string) => new RegExp(`(?:^|;)\\s*${property}:\\s*([^;]+)`).exec(body)?.[1];
  const written = own('color'), color = written && colorsIn(written)[0], known = elsewhere[name];
  // 圖示旁邊都有字，不單靠它認。
  if (!color || typeof known === 'string' || / \.ic$|> \.ic$/.test(name)) return null;
  const size = own('font-size') ?? '', px = sizes[/--t-(\w+)/.exec(size)?.[1] ?? ''] ?? Number(/^(?:calc\()?([\d.]+)px/.exec(size)?.[1] ?? 14);
  const behind = colorsIn(own('background(?:-color)?') ?? ''), stroke = colorsIn(own('--stroke') ?? own('-webkit-text-stroke(?:-color)?') ?? '');
  const surfaces = known ? known.flatMap(item => item.startsWith('--') ? [tokens.get(item)!] : [item])
    : behind.length ? behind : stroke.length ? stroke : (light(color) < .2 ? sail : enamel).map(item => tokens.get(item)!);
  return { name, ratio: Math.min(...surfaces.map(surface => contrast(color, surface))), need: px >= 18.66 ? 3 : 4.5 };
}

const files = (readdirSync('src/game', { recursive: true }) as string[]).map(file => file.replaceAll('\\', '/')).filter(file => file.endsWith('.css') && !/viewer|perf/.test(file));
const all = [...rulesOf('components', readFileSync('art/ui/components.css', 'utf8')), ...files.flatMap(file => rulesOf(file.split('/').at(-1)!.replace('.css', ''), readFileSync('src/game/' + file, 'utf8')))];

describe('文字看得清楚', () => {
  it('算法和公認的數字一致', () => {
    expect(contrast('#000', '#fff')).toBeCloseTo(21);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 1);
  });
  it('每條規則的字色和底色都夠', () => {
    const checked = all.flatMap(rule => check(rule) ?? []), poor = checked.filter(({ ratio, need }) => ratio < need);
    expect(checked.length).toBeGreaterThan(200);
    expect(poor.filter(({ name }) => !waiting.has(name)).map(({ name, ratio, need }) => `${name}：${ratio.toFixed(2)}，要 ${need}`)).toEqual([]);
    // 改好的要從待處理名單拿掉，名單只會變短。
    expect([...waiting].filter(name => !poor.some(item => item.name === name))).toEqual([]);
    expect(Object.keys(elsewhere).filter(name => !all.some(rule => rule.name === name))).toEqual([]);
  });
  it.each([
    ['帆布牌上的字', sail, ['--ink', '--enamel', '--enamel-lo', '--go-lo', '--safe-lo', '--hurt-lo', '--go-ink'], 4.5],
    ['琺瑯牌上的字', enamel, ['--sail', '--brass-hi'], 4.5],
    ['深底上的字', ['--ink', '--enamel-lo'], ['--sail', '--brass-hi', '--brass'], 4.5],
    ['選中的黃牌', ['#ffe98d', '#f7a823'], ['--ink'], 4.5],
    ['描邊字', ['--ink', '--go-ink', '--enamel-lo', '--hurt-lo', '--safe-lo'], ['--sail'], 4.5],
    ['橘底白字', ['--go-mid', '--go-lo'], ['#ffffff'], 4.5],
  ] as const)('%s', (_, surfaces, texts, need) => {
    const color = (item: string) => tokens.get(item) ?? item;
    for (const text of texts) for (const surface of surfaces) expect(contrast(color(text), color(surface)), `${text} 在 ${surface}`).toBeGreaterThanOrEqual(need);
  });
  it('港口的驚嘆號：底色畫在 ::before，另外比', () => {
    const surfaces = colorsIn(/background:\s*([^;]+)/.exec(all.find(({ name }) => name === 'port .port-new::before')!.body)![1]!);
    expect(surfaces).toHaveLength(2);
    for (const surface of surfaces) expect(contrast('#ffffff', surface), surface).toBeGreaterThanOrEqual(4.5);
  });
  it.each([
    ['battle .end-turn .doom::before', 4.5], // 收招鈕上的「會倒下！」
    ['battle .foe-next .big::after', 3], // 「下一招」的圖示，沒有字
  ])('%s：底色畫在偽元素上，另外和白色比', (name, need) => {
    const bodies = all.filter(rule => rule.name === name), surfaces = colorsIn(/background:\s*([^;]+)/.exec(bodies.find(({ body }) => body.includes('linear-gradient'))!.body)![1]!);
    expect(surfaces).toHaveLength(2);
    for (const surface of surfaces) expect(contrast('#ffffff', surface), surface).toBeGreaterThanOrEqual(need);
  });
  it('不夠清楚的抓得到', () => {
    expect(check({ name: '假的 .a', body: 'color: #999; background: #fff' })).toMatchObject({ need: 4.5 });
    const { ratio, need } = check({ name: '假的 .a', body: 'color: #999; background: #fff' })!;
    expect(ratio).toBeLessThan(need);
  });
});
