// 製作名單列什麼。全部從登記算出來：素材與聲音是 asset.json，套件是 packages.json。只算資料，不碰畫面。
import type { AudioEntry } from '../../audio/registry';
import type { AssetEntry } from '../../shell/asset-rules';

/** 名單上的一項。`covers` 是它涵蓋哪些登記，測試用來確認一項都沒漏。 */
export interface Credit {
  /** 小字：用在哪裡。 */
  readonly role?: string;
  readonly name: string;
  readonly url?: string;
  /** 誰做的。 */
  readonly by?: string;
  readonly license?: string;
  readonly licenseUrl?: string;
  /** 改了什麼。 */
  readonly note?: string;
  readonly covers: readonly string[];
}
export interface Chapter { readonly id: string; readonly title: string; readonly credits: readonly Credit[] }
export interface Package { readonly name: string; readonly version: string; readonly license: string; readonly by: string; readonly url: string; readonly shipped: boolean }

const isAudio = (entry: AssetEntry): entry is AudioEntry => entry.kind === 'audio';

/** 署名文字的寫法是「作品 — 作者，授權（條款網址），作品網址，改動」，疊了好幾個檔案的用「；」接起來。 */
const signed = /^(.+?) — (.+?)，([^，（]+)（(https:[^）]+)），(https:[^，\s]+)(?:，(.+))?$/;
function sounds(entries: readonly AudioEntry[], role?: (use: string) => string): Credit[] {
  const works = new Map<string, Credit>();
  for (const { id, use, sound, source, license } of entries) for (const text of sound.credit.split('；')) {
    const found = signed.exec(text);
    const work: Omit<Credit, 'covers'> = found
      ? { name: found[1]!, by: found[2]!, license: found[3]!, licenseUrl: found[4]!, url: found[5]!, note: found[6] }
      // 寫法不同就整段照抄，不能漏掉署名。
      : { name: text, by: source.author, license: license.name, licenseUrl: sound.licenseUrl, url: source.url };
    const key = `${work.name}|${work.by}`, before = works.get(key);
    const roles = role && [...new Set([...before?.role?.split('、') ?? [], role(use)])].join('、');
    works.set(key, { ...work, ...roles ? { role: roles } : {}, covers: [...before?.covers ?? [], id] });
  }
  return [...works.values()];
}

/** 圖片放在哪一類資料夾，名單上怎麼叫。 */
export const kinds: Readonly<Record<string, string>> = {
  bosses: '巨獸', cards: '牌面', characters: '角色', cutins: '大招特寫', faces: '頭像', icons: '圖示', install: '主畫面圖示', portraits: '立繪',
  scenes: '場景', story: '劇情圖', swords: '劍', title: '標題',
};
const kindOf = ({ id }: AssetEntry) => kinds[id.split('/')[0]!] ?? id.split('/')[0]!;

/** 用什麼做的，從登記的來源說明看出來。 */
const made = /^(?:本機 (\S+) 內建生圖|以程式畫)/;
function craft({ source }: AssetEntry): string {
  if (source.kind === 'external') return source.author!;
  const tool = made.exec(source.method)?.[1];
  if (tool) return `${tool} 內建生圖`;
  return made.test(source.method) ? '程式繪製' : '定稿圖裁切與合成';
}
function pictures(entries: readonly AssetEntry[]): Credit[] {
  const groups = new Map<string, AssetEntry[]>();
  for (const entry of entries) {
    const key = [craft(entry), entry.license.name, entry.source.url].join('|');
    groups.set(key, [...groups.get(key) ?? [], entry]);
  }
  return [...groups.values()].sort((one, two) => two.length - one.length).map(list => {
    const [first] = list as [AssetEntry], count = new Map<string, number>();
    for (const entry of list) count.set(kindOf(entry), (count.get(kindOf(entry)) ?? 0) + 1);
    return { name: craft(first), by: [...count].sort((one, two) => two[1] - one[1]).map(([kind, many]) => `${kind} ${many}`).join('　'),
      license: first.license.name, url: first.source.url, covers: list.map(({ id }) => id) };
  });
}

/** 標題字是拿字型描出來的，授權寫在條文裡。 */
const lettering = /^以 (.+?) 的字形/;
function fonts(entries: readonly AssetEntry[]): Credit[] {
  return [
    ...entries.map(({ id, use, source, license }): Credit => lettering.test(source.method)
      ? { role: `${use}的字形`, name: lettering.exec(source.method)![1]!, license: /採 ([^，]+)/.exec(license.terms)?.[1] ?? license.name, covers: [id] }
      : { role: use, name: source.method, by: source.author, url: source.url, license: license.name, covers: [id] }),
    { role: '其他文字', name: '裝置內建字型', note: '沒有另外附字型檔', covers: [] },
  ];
}

/** 打包時只留遊戲用得到的登記：做法、紀錄和條文的全文留在專案裡，不讓玩家開標題時就下載。名單列出來的要一模一樣。 */
export function brief(entry: AssetEntry): AssetEntry {
  // 署名那一段已經寫了作品、作者、授權和網址，名單只用它；寫法不同的才要其他欄位。
  if (isAudio(entry)) return entry.sound.credit.split('；').every(text => signed.test(text))
    ? { ...entry, source: { kind: entry.source.kind, method: '' }, license: { name: entry.license.name, terms: '' }, sound: { ...entry.sound, title: '', licenseUrl: '' } } as AudioEntry : entry;
  if (entry.kind === 'font' || entry.source.kind === 'external' || lettering.test(entry.source.method)) return entry;
  return { ...entry, source: { kind: 'original', method: made.exec(entry.source.method)?.[0] ?? '' }, license: { name: entry.license.name, terms: '' } };
}

const program = ({ name, version, license, by, url }: Package): Credit => ({ name: `${name} ${version}`, by, license, url, covers: [name] });

/** `role` 決定曲子的用途怎麼寫，還沒遇到的不先說破。 */
export function chapters(entries: readonly AssetEntry[], packages: readonly Package[], role = (use: string) => use): Chapter[] {
  const audio = entries.filter(isAudio), rest = entries.filter(entry => !isAudio(entry)), music = (entry: AssetEntry) => entry.id.startsWith('audio/music-');
  const typed = (entry: AssetEntry) => entry.kind === 'font' || lettering.test(entry.source.method);
  return [
    { id: 'music', title: '音樂', credits: sounds(audio.filter(music), role) },
    { id: 'sound', title: '音效', credits: sounds(audio.filter(entry => !music(entry))) },
    { id: 'art', title: '美術', credits: pictures(rest.filter(entry => !typed(entry))) },
    { id: 'font', title: '字型', credits: fonts(rest.filter(typed)) },
    { id: 'program', title: '程式套件', credits: packages.filter(({ shipped }) => shipped).map(program) },
    { id: 'tool', title: '製作工具', credits: packages.filter(({ shipped }) => !shipped).map(program) },
  ].filter(({ credits }) => credits.length);
}
