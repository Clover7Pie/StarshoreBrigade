import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';

const cell = 256, tag = 72;
// 和介面同一套系統粗體（art/ui/tokens.css 的 --font）。
const font = (size: number) => `900 ${size}px "Noto Sans TC", "PingFang TC", "Noto Sans CJK TC", "Microsoft JhengHei", sans-serif`;

/** 技能名稱：每個字一格的貼圖，加上底下的筆刷橫條和角色名牌。長度單位是一個字的寬。 */
export function writeTitle(text: string, name: string, high: string): { texture: CanvasTexture; geometry: BufferGeometry; wide: number } {
  const chars = [...text], count = Math.max(1, chars.length), canvas = document.createElement('canvas');
  canvas.width = cell * count; canvas.height = cell + tag;
  const ink = canvas.getContext('2d')!;
  ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.lineJoin = 'round';
  chars.forEach((char, i) => {
    const x = cell * (i + .5), y = cell * .53, fill = ink.createLinearGradient(0, cell * .12, 0, cell * .9);
    fill.addColorStop(0, '#ffffff'); fill.addColorStop(.52, '#fff9e8'); fill.addColorStop(.56, high); fill.addColorStop(1, '#fff2b8');
    ink.save(); ink.beginPath(); ink.rect(cell * i, 0, cell, cell); ink.clip();
    ink.font = font(196);
    // 帆布白的字、深色粗邊、再一圈黃銅，和介面的大字一樣。
    ink.strokeStyle = '#f2b637'; ink.lineWidth = 34; ink.strokeText(char, x, y);
    ink.strokeStyle = '#161c46'; ink.lineWidth = 24; ink.strokeText(char, x, y);
    ink.fillStyle = fill; ink.fillText(char, x, y);
    ink.restore();
  });
  ink.font = font(46); ink.strokeStyle = '#161c46'; ink.lineWidth = 12; ink.fillStyle = '#fff9e8';
  const label = Math.min(canvas.width, ink.measureText(name).width + 28);
  ink.textAlign = 'left'; ink.strokeText(name, 12, cell + tag / 2); ink.fillText(name, 12, cell + tag / 2);

  const texture = new CanvasTexture(canvas), spots: number[] = [], maps: number[] = [], middles: number[] = [], orders: number[] = [], index: number[] = [], step = .9;
  texture.premultiplyAlpha = true; texture.minFilter = LinearMipmapLinearFilter; texture.magFilter = LinearFilter; texture.generateMipmaps = true;
  const add = (x0: number, y0: number, x1: number, y1: number, [u0, v0, u1, v1]: readonly number[], order: number) => {
    const from = spots.length / 3;
    for (const [x, y, u, v] of [[x0, y0, u0, v0], [x1, y0, u1, v0], [x0, y1, u0, v1], [x1, y1, u1, v1]] as const) { spots.push(x, y, 0); maps.push(u!, v!); middles.push((x0 + x1) / 2, (y0 + y1) / 2); orders.push(order); }
    index.push(from, from + 1, from + 2, from + 2, from + 1, from + 3);
  };
  const wide = step * count, tall = canvas.height;
  add(-.75, -.50, wide + .12, .06, [0, 0, 1, 1], -1);
  chars.forEach((_, i) => add(i * step - .05, -.5, i * step + .95, .5, [i / count, 1 - cell / tall, (i + 1) / count, 1], i));
  add(.02, .47, .02 + label / cell, .47 + tag / cell, [0, 0, label / canvas.width, 1 - cell / tall], 99);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(maps), 2));
  geometry.setAttribute('middle', new BufferAttribute(new Float32Array(middles), 2));
  geometry.setAttribute('order', new BufferAttribute(new Float32Array(orders), 1));
  geometry.setIndex(index);
  return { texture, geometry, wide };
}
