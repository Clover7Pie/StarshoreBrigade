// 把定稿原圖做成標題用的網頁尺寸。用法：node art/title/make-textures.mjs <千鳥大立繪> <海灘背景圖>
// 需要 ImageMagick。原始大圖不進版控，立繪是平底、還沒去背的 chidori-portrait.png。
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [portrait, beach] = process.argv.slice(2);
if (!portrait || !beach) throw Error('請指定兩張原圖');
const out = name => fileURLToPath(new URL('../../src/assets/title/' + name, import.meta.url));
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 28 });
const webp = (args, name, quality, input) => magick([...args, '-quality', String(quality),
  '-define', 'webp:method=6', '-define', 'webp:alpha-quality=95', '-strip', out(name)], input);

/** 平底去背，保留原本的描邊：底色區從四邊長進來，交界的像素依「底色混了多少描邊色」換算透明度。 */
function cutout(file) {
  const [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number);
  const d = magick([file, '-depth', '8', 'rgba:-']), n = w * h, back = new Uint8Array(n);
  // 底色左右略有不同，用上緣兩角內插。
  const corner = x0 => [0, 1, 2].map(c => { let sum = 0; for (let y = 4; y < 16; y++) for (let x = 0; x < 12; x++) sum += d[(y * w + x0 + x) * 4 + c]; return sum / 144; });
  const a = corner(4), b = corner(w - 16), base = (x, c) => a[c] + (b[c] - a[c]) * x / w;
  const off = p => Math.max(...[0, 1, 2].map(c => Math.abs(d[p * 4 + c] - base(p % w, c))));
  const near = p => { const x = p % w; return [x && p - 1, x < w - 1 && p + 1, p >= w && p - w, p < n - w && p + w].filter(q => q !== false && q !== 0); };
  const flood = (seed, limit) => {
    const found = [seed]; back[seed] = 1;
    for (let i = 0; i < found.length; i++) for (const q of near(found[i])) if (back[q] !== 1 && off(q) < limit) { back[q] = 1; found.push(q); }
    return found;
  };
  for (let x = 0; x < w; x++) for (const p of [x, n - w + x]) if (!back[p] && off(p) < 13) flood(p, 13);
  for (let y = 0; y < h; y++) for (const p of [y * w, y * w + w - 1]) if (!back[p] && off(p) < 13) flood(p, 13);
  // 被手臂或背帶圍住的底色：要夠大、顏色夠平才算，避免挖到淺色外套。
  for (let p = 0; p < n; p++) if (!back[p] && off(p) < 5) {
    const found = flood(p, 7), xs = found.map(q => q % w), ys = found.map(q => q / w | 0);
    const spread = found.reduce((sum, q) => sum + off(q), 0) / found.length, box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    // 外套偏紫，底色不偏，用紅綠差分辨。
    const cool = found.reduce((sum, q) => sum + d[q * 4 + 1] - d[q * 4], 0) / found.length;
    if (found.length < 25 || spread > 4.5 || cool < -1.5) { for (const q of found) back[q] = 2; continue; }
    // 確定是底色後放寬，把裡面的雜點和邊緣一起收掉。
    for (const q of found) for (const r of near(q)) if (back[r] !== 1 && off(r) < 22) flood(r, 22);
    console.log('圍住的底色', found.length, '像素', box.join(), '平均偏差', spread.toFixed(2), '綠減紅', cool.toFixed(2));
  }
  const result = Buffer.from(d);
  for (let p = 0; p < n; p++) {
    if (back[p] === 1) { result.fill(0, p * 4, p * 4 + 4); continue; }
    const x = p % w, y = p / w | 0; let edge = false, ink = p, dark = Infinity;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const q = Y * w + X;
      if (back[q] === 1) { edge ||= Math.max(Math.abs(i), Math.abs(j)) < 3; continue; }
      const light = d[q * 4] + d[q * 4 + 1] + d[q * 4 + 2]; if (light < dark) { dark = light; ink = q; }
    }
    if (!edge) continue;
    let up = 0, down = 0;
    for (let c = 0; c < 3; c++) { const full = d[ink * 4 + c] - base(x, c); up += (d[p * 4 + c] - base(x, c)) * full; down += full * full; }
    const alpha = Math.min(1, Math.max(0, up / down));
    for (let c = 0; c < 3; c++) result[p * 4 + c] = d[ink * 4 + c];
    result[p * 4 + 3] = alpha < .1 ? 0 : Math.round(alpha * 255);
  }
  return { raw: ['-size', `${w}x${h}`, '-depth', '8', 'rgba:-'], data: result };
}

// 四周留 8 像素透明，取樣時不會沾到邊。
const { raw, data } = cutout(portrait), tidy = ['-trim', '+repage', '-bordercolor', 'none', '-border', '8'];
webp([...raw, ...tidy], 'chidori/full.webp', 88, data);
webp([...raw, ...tidy, '-resize', 'x960'], 'chidori/small.webp', 86, data);
// 只取海平線（第 416 列）以上的天空。
const sky = ['-crop', '1672x415+0+0', '+repage'];
webp([beach, ...sky], 'sky/full.webp', 88);
webp([beach, ...sky, '-resize', '1280x'], 'sky/small.webp', 84);
