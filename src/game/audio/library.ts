// 聲音素材自動彙整：新增 `src/assets/audio/<名稱>/` 就會出現，不必改這裡。
import type { Clip } from './engine';
import type { AudioEntry } from './registry';

export const entries = Object.values(import.meta.glob<AudioEntry>('../../assets/audio/*/asset.json', { eager: true, import: 'default' }));
const urls = import.meta.glob<string>(['../../assets/audio/*/*', '!**/asset.json'], { eager: true, import: 'default', query: '?url&no-inline' });

export const clips: Readonly<Record<string, Clip>> = Object.fromEntries(entries.flatMap(entry => {
  const url = urls[`../../assets/${entry.id}/${entry.files.full.file}`];
  if (!url) return [];
  const { gainDb, loop, loopStart, loopEnd } = entry.sound;
  return [[entry.id.replace(/^audio\//, ''), { url, gainDb, loop, loopStart, loopEnd }]];
}));

/** 製作名單用：每個作品一行署名（同一段文字只列一次）。 */
export const audioCredits = () => [...new Map(entries.map(({ sound, license, source }) =>
  [sound.credit, { title: sound.title, author: source.author!, license: license.name, licenseUrl: sound.licenseUrl, url: source.url!, credit: sound.credit }])).values()];
