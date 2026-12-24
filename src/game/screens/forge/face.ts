// 夥伴的頭像：直接從大立繪的拼圖裁一塊，不另外出圖。
import type { Hero } from '../../../hunt/heroes';
import type { PortraitLayout } from '../../portrait/types';
import { assets, assetUrl } from '../../shell/catalog';

const layouts = import.meta.glob<PortraitLayout>('../../../assets/portraits/*/layout.json', { eager: true, import: 'default' });
/** 放進一個正方形的框當背景。沒有大立繪的人回傳空字串。 */
export function faceStyle(hero: Hero, size: 'full' | 'small'): string {
  const layout = layouts[`../../../assets/portraits/${hero}/layout.json`], entry = assets.get('portraits/' + hero);
  if (!layout || !entry) return '';
  const { face: { box: [x, y, w, h] }, body, sheet: [wide, tall] } = layout;
  // 以臉為中心往外多抓一圈，髮型才看得出是誰。
  const side = Math.max(w, h) * 1.28, left = x + w / 2 - side / 2 - body.box[0] + body.at[0], top = Math.max(0, y + h * .42 - side / 2 - body.box[1] + body.at[1]);
  const at = (from: number, whole: number) => (from / (whole - side) * 100).toFixed(2);
  return `background-image:url('${assetUrl(entry, size)}');background-size:${(wide / side * 100).toFixed(2)}% ${(tall / side * 100).toFixed(2)}%;background-position:${at(left, wide)}% ${at(top, tall)}%`;
}
