import chidori from '../../assets/portraits/chidori/layout.json';
import homura from '../../assets/portraits/homura/layout.json';
import { assets, assetUrl } from '../shell/catalog';
import type { Line, Mood } from './lessons';

/** 大立繪上頭的範圍，立繪原圖的座標。 */
const heads = { chidori: { layout: chidori, view: '262 -6 640 560' }, homura: { layout: homura, view: '318 86 640 560' } } as const;

/**
 * 說話的人的小頭像：從序章已經載過的立繪拼圖裡取頭，再疊上表情，不必另外準備圖。
 * 兩種大小的拼圖座標相同，`textures` 照裝置選，才會用到序章載過的同一張。
 */
export function headArt(who: Line['who'], mood: Mood, textures: 'full' | 'small'): string {
  const { layout: { sheet, body, face }, view } = heads[who], url = assetUrl(assets.get('portraits/' + who)!, textures);
  const piece = ([x, y, w, h]: readonly number[], [left, top]: readonly number[]) =>
    `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${left} ${top} ${w} ${h}"><image href="${url}" width="${sheet[0]}" height="${sheet[1]}"/></svg>`;
  return `<svg viewBox="${view}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${piece(body.box, body.at)}${piece(face.box, face.moods[mood].open)}</svg>`;
}
