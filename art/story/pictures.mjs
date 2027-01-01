// 序章劇情圖：把「完整的圖」和「拿掉主角的背景」相減，切成背景和前景，鏡頭移動時才有層次。
// 用法：node art/story/pictures.mjs [圖…]　需要 ImageMagick。原始大圖不進版控。
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bleedColor } from '../../scripts/art/lib/clean.mjs';
import { blur1, clone, components, crop, load, magick, make, sample, saveWebp } from '../../scripts/art/lib/img.mjs';
import { mask, shrink } from './shapes.mjs';

const at = path => fileURLToPath(new URL(path, import.meta.url));
const root = at('../../'), main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = process.env.STORY_SOURCE ?? join(main(), '.scratch/anime-overhaul/art-src/story/'), pad = 6;

/** 背景的顏色：晴天是天藍、粉紫雲、海水；暴風雨是藍紫天空、青色的浪和白沫。 */
const fair = (r, g, b) => b > r - 3 && r + g + b > 285, storm = (r, g, b) => b - r > 36 && g + b > 100 || Math.min(r, g, b) > 185 && b >= r;
/** rough：主角大概的範圍；solid：一定是主角的地方，顏色像背景也不挖掉；melt：和背景融在一起的地方（倒影、浪花），直接用柔邊帶過。座標是原圖像素。 */
const pictures = {
  town: { use: '清晨的星岸港，巨蟹趴在外海替小鎮擋浪', layers: [
    { id: 'crab', air: () => false, rough: [[680,390],[800,280],[900,270],[1010,330],[1010,240],[1040,170],[1100,90],[1200,90],[1400,50],[1480,60],[1580,190],[1580,400],[1640,520],[1630,545],[690,548]], melt: [[[690,520],[1640,520],[1640,600],[1560,720],[1300,770],[900,720],[700,640]]], soft: 14 }] },
  rampage: { use: '暴風雨中失控的巨蟹封住航道', layers: [
    { id: 'crab', air: storm, rough: [[280,340],[330,250],[430,212],[560,215],[650,250],[720,320],[790,320],[740,240],[650,215],[635,140],[690,80],[770,85],[790,130],[785,200],[800,260],[870,290],[930,220],[830,150],[850,130],[960,160],[1060,140],[1080,80],[1130,120],[1180,130],[1210,130],[1300,80],[1330,90],[1300,190],[1370,170],[1350,250],[1455,230],[1400,320],[1360,345],[1395,380],[1440,520],[1330,560],[1340,585],[640,585],[690,490],[560,520],[420,500],[310,390],[360,380]], 
      solid: [[[590,270],[640,285],[700,330],[700,400],[600,400],[560,370],[570,330]], [[1180,215],[1225,150],[1300,98],[1285,160],[1280,250],[1200,250]], [[345,425],[370,432],[440,412],[520,400],[640,420],[650,470],[540,498],[430,485],[370,455]],
        [[895,285],[940,235],[955,245],[940,270]], [[1040,240],[1100,195],[1150,185],[1145,240],[1080,255]], [[1290,230],[1355,180],[1330,240],[1290,260]], [[790,480],[960,495],[1010,440],[1100,400],[1330,420],[1400,470],[1400,520],[960,560],[800,520]]],
      melt: [[[610,560],[690,505],[760,520],[960,540],[1100,470],[1300,440],[1440,500],[1420,590],[1200,632],[900,640],[680,640],[610,600]]], soft: 13 }] },
  team: { use: '星岸破魔團成立：千鳥衝太快，焰華舉著劍在後面追', layers: [
    { id: 'homura', air: fair, rough: [[120,290],[145,190],[165,150],[340,0],[370,0],[370,30],[272,165],[233,230],[224,240],[230,300],[245,335],[270,345],[262,310],[244,290],[246,262],[250,235],[290,205],[293,175],[335,145],[380,138],[470,170],[530,260],[528,345],[470,370],[530,400],[540,320],[580,300],[640,340],[635,385],[590,440],[540,510],[470,480],[455,540],[480,600],[500,650],[455,680],[460,776],[352,776],[335,702],[305,706],[270,776],[140,776],[140,720],[190,680],[175,610],[205,540],[235,500],[285,480],[304,470],[308,440],[300,408],[240,392],[180,360],[165,310]], 
      solid: [[[222,158],[300,66],[330,38],[356,20],[332,68],[300,114],[252,165]]], sword: { from: [238,165], to: [360,17], wide: 26, length: 470 } },
    { id: 'chidori', air: fair, rough: [[635,390],[640,360],[710,290],[705,260],[745,165],[830,155],[950,185],[1015,240],[990,170],[1060,85],[1200,65],[1290,120],[1325,240],[1310,300],[1360,260],[1480,220],[1600,178],[1615,200],[1560,280],[1420,340],[1245,420],[1205,455],[1165,550],[1140,560],[1128,640],[1098,680],[1150,735],[1150,776],[795,776],[840,760],[885,690],[840,684],[798,640],[798,600],[840,560],[850,530],[900,494],[935,492],[978,464],[960,452],[940,462],[905,472],[902,410],[960,386],[908,386],[870,420],[830,475],[798,480],[790,530],[765,548],[728,515],[727,495],[745,465],[758,440],[764,410],[790,380],[790,330],[720,380],[680,460],[650,450]],
      solid: [[[775,425],[800,380],[880,330],[900,322],[950,318],[1000,296],[1030,290],[1060,310],[1110,350],[1110,420],[1050,500],[1000,480],[980,462],[1010,430],[1003,383],[905,381],[870,408],[815,458],[780,440]], [[1000,395],[960,402],[915,420],[911,452],[925,455],[950,440],[985,432],[1040,410],[1075,375],[1040,365]],
        [[1228,330],[1300,300],[1350,280],[1368,266],[1455,234],[1482,278],[1390,328],[1290,372],[1232,402]], [[1140,540],[1152,545],[1185,480],[1195,445],[1150,500]], [[890,650],[960,590],[1110,640],[1080,680],[1126,732],[1132,775],[845,775],[900,690]]] }] },
};

/**
 * 結局的圖：背景是改圖拿掉主角得到的，其他地方幾乎一模一樣，相減就分得出主角，只要寫大概的範圍。
 * lift：用 cutout 切。from：這個高度以下，只是變暗的地方算影子，留在背景。split：一塊一層，代號後面加編號，從左到右。
 * dark：只要深色的碎塊。over：疊在哪一層前面，那一層在它底下要往裡補幾像素，兩層錯開時才不會露出破洞。
 * stay：影子和倒影留在背景裡，主角動的時候才不會拖著地上的影子滑。deep：影子往主角底下補多深，主角會浮起來的要深一點。sky：天空往上多拉幾像素，舉高的手才不會被右上角的按鈕擋住。turn：背景左右對調，主角不翻面。
 * place：主角縮小、擺到別的位置（by 是倍率，at 是左上角），腳下補影子。tufts：從背景剪一叢草，縮小後種在主角腳前面。
 * plain：整塊都用背景圖，兩張圖的鐵鏈畫得不一樣高，拼起來會斷。
 */
const everywhere = [[0,0],[1672,0],[1672,941],[0,941]];
/** 放大看時描的點換回原圖座標。 */
const traced = (by, x0, y0, polys) => polys.map(poly => poly.map(([x, y]) => [x / by + x0, y / by + y0]));
// 信封、碎片和小艇的形狀很單純，直接描邊。
const letters = traced(2, 1060, 80, [[[58,475],[98,437],[172,487],[155,531]], [[86,574],[174,551],[219,602],[137,633]], [[154,670],[235,636],[290,684],[209,721]], [[260,605],[348,578],[387,622],[300,658]]]);
const shards = traced(3, 560, 60, [
  [[237,600],[231,560],[240,450],[290,340],[390,230],[520,150],[660,106],[760,98],[812,108],[780,190],[718,262],[712,320],[688,390],[655,385],[634,374],[520,438],[390,480],[345,525],[310,570]],
  [[375,490],[520,446],[640,392],[664,460],[630,545],[600,592],[550,580],[480,592],[400,600],[345,620],[322,590],[335,540]],
  [[800,200],[808,140],[845,122],[860,140],[856,172],[875,212],[835,260],[800,318],[738,360],[718,345],[724,268]], [[880,186],[900,120],[950,118],[1006,140],[985,160],[938,190]], [[1078,100],[1100,62],[1144,50],[1130,95],[1092,118]], [[1086,235],[1106,190],[1185,134],[1258,150],[1312,203],[1266,274],[1160,255]],
  [[1416,155],[1436,140],[1450,150],[1440,168],[1420,170]], [[1374,240],[1385,212],[1422,208],[1420,240],[1400,254]], [[1174,400],[1186,350],[1236,340],[1236,372],[1216,402],[1184,410]],
  [[1378,342],[1420,430],[1436,540],[1420,650],[1370,760],[1312,820],[1290,790],[1230,802],[1160,800],[1115,835],[1080,880],[1000,930],[935,958],[850,934],[838,880],[862,825],[890,790],[888,730],[930,680],[992,598],[1100,582],[1180,520],[1240,470],[1252,440],[1310,410]],
  [[980,972],[1050,905],[1120,845],[1170,822],[1262,814],[1276,845],[1200,920],[1090,968]], [[392,735],[466,692],[545,722],[552,772],[585,800],[582,880],[566,906],[490,850],[430,800]], [[598,1002],[655,940],[690,870],[784,838],[778,938],[720,975],[650,1004]],
  [[54,555],[66,520],[98,488],[141,490],[136,520],[100,558],[65,562]], [[138,618],[144,596],[165,592],[168,610],[152,626]], [[204,688],[214,664],[250,658],[240,680],[215,692]], [[238,822],[250,770],[280,762],[308,768],[302,798],[262,830]], [[490,1098],[496,1060],[548,1036],[550,1058],[526,1094]], [[1588,568],[1604,566],[1636,592],[1632,614],[1606,606]], [[1430,845],[1440,800],[1456,786],[1506,845],[1470,908],[1452,904]],
]);
const boats = traced(3, 180, 430, [[[72,530],[88,470],[130,425],[92,368],[98,345],[126,344],[136,366],[160,405],[215,382],[232,372],[240,310],[280,262],[330,240],[304,196],[310,174],[332,174],[340,196],[352,234],[420,238],[480,270],[512,320],[510,290],[540,235],[600,198],[622,168],[620,60],[630,46],[645,58],[690,62],[735,88],[780,92],[735,130],[690,122],[645,104],[652,165],[672,186],[740,210],[788,262],[804,320],[796,356],[740,424],[800,480],[820,530],[846,460],[890,415],[940,396],[930,350],[950,325],[935,306],[960,290],[985,264],[1020,270],[1038,306],[1082,340],[1132,368],[1126,386],[1092,390],[1140,420],[1182,470],[1196,500],[1220,450],[1270,415],[1335,404],[1342,365],[1336,340],[1356,324],[1380,342],[1362,370],[1358,402],[1420,420],[1470,470],[1496,530],[1494,590],[1470,622],[1350,634],[1230,628],[1200,610],[1190,640],[1110,662],[960,668],[850,655],[820,640],[806,672],[700,692],[560,696],[450,682],[420,640],[402,658],[300,672],[170,676],[95,660],[74,600]]]);
/** 白靴和白外套跟濕石板太像，相減會破洞，圈出一定是人的地方。 */
const yukino = [
  [[640,125],[690,110],[710,126],[711,188],[690,202],[640,212],[622,200],[624,150]],
  [[640,206],[612,213],[607,240],[625,250],[618,300],[600,340],[592,360],[594,378],[606,380],[628,330],[642,304],[655,330],[640,390],[600,450],[568,500],[640,526],[655,526],[690,400],[730,522],[764,522],[746,440],[726,330],[728,284],[765,278],[768,262],[746,225],[736,190],[729,170],[717,165],[712,200],[690,206]],
  [[650,480],[690,400],[735,520],[735,540],[696,548],[680,490],[655,525],[648,545],[615,533]], [[575,380],[592,376],[591,395],[590,424],[576,430],[566,410]],
  [[616,533],[647,543],[623,585],[630,641],[610,648],[593,637],[575,620],[576,605],[594,585]], [[697,548],[732,533],[750,600],[752,620],[796,648],[794,654],[750,668],[738,668],[733,630],[722,600]],
];
/** 夜月鋪在地上的衣襬有一段和影子同色，還有兩綹細髮，也圈出來。 */
const hem = traced(4, 10, 470, [
  [[36,614],[120,560],[240,505],[380,482],[610,484],[700,448],[790,432],[900,438],[1000,470],[1020,500],[1180,400],[1400,200],[1590,200],[1590,560],[1400,610],[1200,690],[1000,770],[1000,830],[880,840],[760,838],[600,795],[480,785],[160,773],[230,725],[400,680],[440,668],[300,625],[200,612]],
  [[830,0],[760,50],[722,110],[714,170],[735,230],[785,268],[785,250],[750,210],[738,160],[752,100],[790,45],[850,0]], [[905,0],[850,60],[808,140],[806,170],[816,150],[860,65],[920,0]],
]);
Object.assign(pictures, {
  'blackout-end': { use: '黑日裂開，光還回各地', layers: [{ id: 'shard', lift: true, split: true, shapes: shards }] },
  reunion: { use: '夜月和狼額頭相貼', stay: [[[0,560],[1672,560],[1672,941],[0,941]]], layers: [{ id: 'pair', lift: true, from: 600, keep: 3000, solid: hem, rough: [[0,60],[1672,60],[1672,690],[700,660],[640,700],[0,700]] }] },
  blockade: { use: '巨蟹橫在航道口，六艘小艇擠成一團', deep: 11, stay: [[[200,520],[560,520],[960,470],[1672,470],[1672,800],[200,800]]], layers: [
    { id: 'crab', lift: true, keep: 3000, gone: 34, rough: [[420,640],[420,560],[440,520],[540,420],[700,370],[800,370],[800,280],[900,270],[990,320],[1000,220],[1040,150],[1080,80],[1300,80],[1400,40],[1672,40],[1672,528],[1610,545],[1120,552],[1010,545],[960,590],[700,612],[640,600]] },
    { id: 'boat', lift: true, over: 'crab', shapes: boats }] },
  homeworld: { use: '夜月的故鄉，光被機器抽走', turn: true, tufts: { cut: [1002, 634, 170, 72], by: .56, at: [[1168, 507], [1238, 511], [1318, 510]] }, layers: [{ id: 'pair', lift: true, keep: 3000, gone: 15, place: { by: .68, at: [1135, 168], shade: [[1206, 536], [1385, 541], [1380, 551], [1215, 547]] }, without: [[[179,611],[199,593],[229,584],[249,577],[249,614],[197,619],[173,621]]], rough: [[150,120],[440,120],[440,500],[520,520],[503,596],[503,640],[497,655],[497,668],[508,688],[505,697],[470,703],[425,704],[403,695],[401,655],[407,640],[423,622],[418,600],[380,600],[378,640],[387,672],[401,688],[399,696],[368,700],[353,700],[352,680],[354,655],[350,600],[327,600],[327,640],[331,668],[341,684],[340,693],[322,699],[301,699],[301,682],[303,655],[302,610],[290,600],[150,660]] }] },
  departure: { use: '雨停的早晨，全隊再出發', fine: 76, sky: 46, plain: [[[1069,318],[1266,318],[1266,366],[1069,366]]], stay: [[[0,560],[1672,560],[1672,941],[0,941]]], layers: [
    { id: 'crew', lift: true, keep: 3000, gone: 30, rough: [[0,60],[1672,60],[1672,700],[0,700]], without: [...letters, [[1085,322],[1164,330],[1170,346],[1164,362],[1085,364]]], solid: [...yukino, [[185,522],[173,570],[203,611],[225,575],[227,522]], [[1260,389],[1274,376],[1287,376],[1290,363],[1299,359],[1319,370],[1319,410],[1257,410]], [[1008,640],[1060,600],[1090,625],[1087,634],[1030,661],[1015,664]]] },
    { id: 'letter', lift: true, split: true, shapes: letters }] },
});

/** 主角的遮罩：從範圍外面往內淹，淹得過去的是背景。和背景圖幾乎一樣、或顏色屬於背景（air）的都淹得過去，描邊會擋住。 */
function subject(full, plate, { rough, air, solid = [], gone = 26, melt, soft = 12 }) {
  const { w, h } = full, n = w * h, inside = mask(w, h, [rough], 0), off = new Float32Array(n), d = full.d, wet = new Uint8Array(n), todo = [];
  for (let i = 0; i < n; i++) off[i] = Math.max(...[0, 1, 2].map(c => Math.abs(d[i * 4 + c] - plate.d[i * 4 + c])));
  const calm = blur1(off, w, h, .8), sure = mask(w, h, solid, 0), open = i => !sure[i] && (calm[i] < gone || air(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
  for (let i = 0; i < n; i++) if (!inside[i]) { wet[i] = 1; todo.push(i); }
  while (todo.length) { const i = todo.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !wet[j] && open(j)) { wet[j] = 1; todo.push(j); } }
  // 主角中間看得穿的洞（鉗子和身體之間、礁石的孔）：夠大又像背景才算。
  const gap = make(w, h); for (let i = 0; i < n; i++) gap.d[i * 4 + 3] = !wet[i] && open(i) && air(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) ? 255 : 0;
  const holes = components(gap, 24, false), through = new Set(holes.list.filter(hole => hole.n > 260 && mean(holes.L, hole, off, w) < 40).map(({ id }) => id));
  // 細碎的殘渣先收掉：只留往內收兩圈之後最大的一塊，再放回原本的大小。
  const body = Float32Array.from(wet, (v, i) => v || through.has(holes.L[i]) ? 0 : 1), core = make(w, h), thin = blur1(body, w, h, 1.4);
  for (let i = 0; i < n; i++) core.d[i * 4 + 3] = thin[i] > .8 ? 255 : 0;
  const { list, L } = components(core, 24), main = blur1(Float32Array.from(L, id => id === list[0].id ? 1 : 0), w, h, 2.2), out = body.map((v, i) => main[i] > .03 ? v : 0), edge = blur1(out, w, h, .9);
  // 往內收一點再柔化，外圈才不會帶到原本的背景。
  for (let i = 0; i < n; i++) edge[i] = Math.max(0, Math.min(1, (edge[i] - .45) / .5));
  if (melt) { const haze = mask(w, h, melt, soft); for (let i = 0; i < n; i++) edge[i] = Math.max(edge[i], haze[i]); }
  return edge;
}
function cutout(full, plate, { shapes, rough = everywhere, without, gone = 26, from = Infinity, keep, dark, solid = [] }) {
  const { w, h } = full, n = w * h;
  if (shapes) { const each = shapes.map(shape => mask(w, h, [shape], .8)); return { whole: each.reduce((a, b) => a.map((v, i) => Math.max(v, b[i]))), each: () => each }; }
  const d = full.d, p = plate.d, inside = mask(w, h, [rough], 0), out = without && mask(w, h, without, 0), sure = mask(w, h, solid, 0), wet = new Uint8Array(n), todo = [], soft = image => [0, 1, 2].map(c => blur1(Float32Array.from({ length: n }, (_, i) => image[i * 4 + c]), w, h, .8));
  const a = soft(d), b = soft(p), open = i => {
    if (dark) return Math.max(a[0][i], a[1][i], a[2][i]) > 150;
    if (off(i) < gone) return true;
    if (i < from * w) return false;
    const k = [0, 1, 2].map(c => a[c][i] / Math.max(8, b[c][i])), most = Math.max(...k), least = Math.min(...k);
    return least > .6 && most < 1.25 && most - least < .13;
  };
  // 改圖會差個一兩像素，和附近最像的一點比。
  const off = i => { let best = 255; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const j = i + y * w + x; if (j >= 0 && j < n) best = Math.min(best, Math.max(Math.abs(a[0][i] - b[0][j]), Math.abs(a[1][i] - b[1][j]), Math.abs(a[2][i] - b[2][j]))); } return best; };
  for (let i = 0; i < n; i++) if (!inside[i] || out?.[i]) { wet[i] = 1; todo.push(i); }
  while (todo.length) { const i = todo.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !wet[j] && !sure[j] && open(j)) { wet[j] = 1; todo.push(j); } }
  const body = make(w, h); for (let i = 0; i < n; i++) body.d[i * 4 + 3] = wet[i] ? 0 : 255;
  const { list, L } = components(body, 24, false), big = list.filter(one => one.n >= keep).sort((one, two) => one.cx - two.cx);
  const edge = ids => { const m = blur1(Float32Array.from(L, id => ids.has(id) ? 1 : 0), w, h, .9); return m.map(v => Math.max(0, Math.min(1, (v - .42) / .5))); };
  return { whole: edge(new Set(big.map(({ id }) => id))), each: () => big.map(({ id }) => edge(new Set([id]))) };
}
/** 離主角遠一點的地方直接用完整圖，改圖時差的那一兩像素就不會在輪廓外面露出來。 */
function keepFar(full, plate, covers, stay, plain = []) {
  const { w, h } = full, near = blur1(Float32Array.from({ length: w * h }, (_, i) => covers.some(m => m[i] > .02) ? 1 : 0), w, h, 5);
  // 改圖的顏色整片偏一點點：拿旁邊的色差往主角的位置補，才不會留下一個淡淡的人影。
  const shaded = stay && mask(w, h, stay, 0), far = near.map((v, i) => v < .02 && !shaded?.[i] ? 1 : 0), scales = [14, 50, 160].map(size => [size, blur1(far, w, h, size)]);
  for (let c = 0; c < 3; c++) {
    const gap = Float32Array.from({ length: w * h }, (_, i) => far[i] * (full.d[i * 4 + c] - plate.d[i * 4 + c])), spread = scales.map(([size, weight]) => blur1(gap, w, h, size).map((v, i) => weight[i] > .04 ? v / weight[i] : NaN));
    for (let i = 0; i < w * h; i++) if (near[i] >= .02) { const fix = spread.find(layer => !Number.isNaN(layer[i])); if (fix) plate.d[i * 4 + c] = plate.d[i * 4 + c] + Math.max(-16, Math.min(16, fix[i])); }
  }
  const whole = mask(w, h, plain, 2);
  for (let i = 0; i < w * h; i++) { const k = Math.max(0, 1 - near[i] * 4) * (1 - whole[i]); for (let c = 0; c < 3; c++) plate.d[i * 4 + c] = Math.round(plate.d[i * 4 + c] * (1 - k) + full.d[i * 4 + c] * k); }
}
/** 影子和倒影留在背景：主角的位置用旁邊的影子往裡補，其餘照完整圖。 */
function settle(full, plate, areas, covers, deep = 5) {
  const { w, h } = full, ground = clone(full), where = mask(w, h, areas, 16);
  const near = blur1(Float32Array.from({ length: w * h }, (_, i) => covers.some(m => m[i] > .02) ? 1 : 0), w, h, 2);
  for (let i = 0; i < w * h; i++) ground.d[i * 4 + 3] = near[i] > .03 ? 0 : 255;
  bleedColor(ground, 215, Math.max(14, deep * 2));
  const reach = blur1(Float32Array.from({ length: w * h }, (_, i) => near[i] > .03 ? 1 : 0), w, h, deep);
  for (let i = 0; i < w * h; i++) { const k = where[i] * (near[i] > .03 ? Math.max(0, 1 - (reach[i] - .5) * 2.6) : 1); for (let c = 0; c < 3; c++) plate.d[i * 4 + c] = Math.round(plate.d[i * 4 + c] * (1 - k) + ground.d[i * 4 + c] * k); }
}
/** 前面那層蓋住的地方，這一層往裡補一圈同色。 */
function tuck(im, cover, steps = 12) {
  const { w, h, d } = im, grown = Float32Array.from(cover, v => v > .02 ? 1 : 0), fat = blur1(grown, w, h, 1.6);
  for (let i = 0; i < w * h; i++) if (fat[i] > .03) d[i * 4 + 3] = 0;
  const solid = Float32Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] > 200 ? 1 : 0), near = blur1(solid, w, h, steps / 2);
  bleedColor(im, 215, steps);
  for (let i = 0; i < w * h; i++) if (fat[i] > .03 && near[i] > .06) d[i * 4 + 3] = 255;
}
function mean(L, { id, x0, y0, x1, y1, n }, off, w) { let sum = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (L[y * w + x] === id) sum += off[y * w + x]; return sum / n; }

/** 劍畫得太短：沿著劍身的方向拉長，寬度、護手和手都不動，劍尖伸出畫面外。 */
function lengthen(im, { from: [gx, gy], to: [tx, ty], wide, length }) {
  const real = Math.hypot(tx - gx, ty - gy), ux = (tx - gx) / real, uy = (ty - gy) / real, before = clone(im), o = [0, 0, 0, 0];
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const dx = x - gx, dy = y - gy, s = dx * ux + dy * uy, t = -dx * uy + dy * ux;
    if (s < 22 || Math.abs(t) > wide || s > length + 4) continue;
    const back = 22 + (s - 22) * (real - 22) / (length - 22);
    sample(before, gx + ux * back - uy * t, gy + uy * back + ux * t, o);
    const p = (y * im.w + x) * 4, a = o[3];
    for (let c = 0; c < 3; c++) im.d[p + c] = a ? o[c] * 255 / a : im.d[p + c];
    im.d[p + 3] = a;
  }
}

/** 天空往上拉高：越上面拉越多，到 260 像素以下完全不動。 */
function backdrop(im, sky, turn, zone = 260) {
  if (!sky && !turn) return im;
  const { w, h } = im, out = make(w, h + sky), o = [0, 0, 0, 0], tall = zone + sky, bend = 1 - sky / zone;
  for (let y = 0; y < h + sky; y++) {
    const t = y / tall, from = y < tall ? zone * (bend * t + (1 - bend) * t * t) : y - sky;
    for (let x = 0; x < w; x++) { sample(im, turn ? w - 1 - x : x, from, o); const p = (y * w + x) * 4; out.d[p] = o[0]; out.d[p + 1] = o[1]; out.d[p + 2] = o[2]; out.d[p + 3] = 255; }
  }
  return out;
}

/** 草比地面亮又偏粉，用紅色的量分得出來。 */
function planted(ground, { cut: [x, y, w, h], by, at }) {
  const patch = crop(ground, x, y, w, h);
  for (let i = 0; i < w * h; i++) { const [r] = patch.d.subarray(i * 4), t = Math.max(0, Math.min(1, (r - 104) / 46)), low = Math.min(1, (h - 1 - Math.floor(i / w)) / 8), side = Math.min(1, i % w / 10, (w - 1 - i % w) / 10); patch.d[i * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t) * low * side); }
  bleedColor(patch, 215, 4);
  const one = shrink(patch, by), left = Math.min(...at.map(([x]) => x)), top = Math.min(...at.map(([, y]) => y)), W = Math.max(...at.map(([x]) => x)) - left + one.w, H = Math.max(...at.map(([, y]) => y)) - top + one.h, im = make(W, H);
  for (const [ox, oy] of at) for (let j = 0; j < one.h; j++) for (let i = 0; i < one.w; i++) { const p = (j * one.w + i) * 4, q = ((oy - top + j) * W + ox - left + i) * 4; if (one.d[p + 3] >= im.d[q + 3]) im.d.set(one.d.subarray(p, p + 4), q); }
  return { box: [left, top, W, H], im };
}

function build(id) {
  const { use, layers, stay, deep, plain, sky = 0, turn = false, tufts, fine = 84 } = pictures[id], full = load(`${source}${id}.png`), plate = load(`${source}${id}-plate.png`), { w, h: real } = full, h = real + sky, cut = [];
  const found = layers.map(layer => { if (!layer.lift) return { layer, masks: [subject(full, plate, layer)] }; const lifted = cutout(full, plate, layer); return { layer, masks: layer.split ? lifted.each() : [lifted.whole] }; });
  if (layers.some(({ lift }) => lift) && !layers.some(({ shapes, split }) => shapes && split && layers.length === 1)) keepFar(full, plate, found.flatMap(({ masks }) => masks), stay, plain);
  if (stay) settle(full, plate, stay, found.flatMap(({ masks }) => masks), deep);
  for (const { layer: one, masks } of found) for (const [nth, m] of masks.entries()) {
    const layer = one.split ? { ...one, id: `${one.id}-${nth + 1}` } : one, im = clone(full);
    for (let i = 0; i < w * real; i++) im.d[i * 4 + 3] = Math.round(m[i] * 255);
    for (const front of found) if (front.layer.over === one.id) for (const cover of front.masks) tuck(im, cover);
    if (layer.sword) lengthen(im, layer.sword);
    bleedColor(im, 215, pad);
    let [x0, y0, x1, y1] = [w, real, 0, 0];
    for (let y = 0; y < real; y++) for (let x = 0; x < w; x++) if (im.d[(y * w + x) * 4 + 3] > 2) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const piece = crop(im, x0, y0, x1 - x0, y1 - y0), { place } = one, small = place ? shrink(piece, place.by) : piece;
    cut.push({ id: layer.id, box: [...place?.at ?? [x0, y0 + sky], small.w, small.h], im: small });
  }
  const back = backdrop(plate, sky, turn);
  for (const { place } of layers) if (place) { const dim = mask(w, h, [place.shade], 5); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) back.d[i * 4 + c] *= 1 - dim[i] * .38; }
  if (tufts) cut.push({ id: 'grass', ...planted(back, tufts) });
  // 排版：背景在上，前景依序排在下面。
  let x = pad, y = h + pad, row = 0;
  for (const layer of cut) { if (x + layer.im.w + pad > w) { x = pad; y += row + pad; row = 0; } layer.at = [x, y]; x += layer.im.w + pad; row = Math.max(row, layer.im.h); }
  const H = Math.ceil((y + row + pad) / 4) * 4, sheet = make(w, H);
  for (const { im, at: [ox, oy] } of [{ im: back, at: [0, 0] }, ...cut]) for (let j = 0; j < im.h; j++) sheet.d.set(im.d.subarray(j * im.w * 4, (j + 1) * im.w * 4), ((oy + j) * w + ox) * 4);
  const out = at(`../../src/assets/story/${id}/`), half = shrink(sheet, .75);
  mkdirSync(out, { recursive: true });
  saveWebp(out + 'full.webp', sheet, fine);
  saveWebp(out + 'small.webp', half, fine - 4);
  writeFileSync(out + 'layout.json', JSON.stringify({ size: [w, h], sheet: [w, H], layers: cut.map(({ id: name, box, at: spot }) => ({ id: name, box, at: spot })) }) + '\n');
  register('story/' + id, `劇情圖：${use}`, { w, h: H }, half, true, '本機 Codex 內建生圖，完整圖和背景圖相減後切成前後兩層（art/story/pictures.mjs）', out);
  if (process.env.STORY_DEBUG) magick(['-size', `${w}x${H}`, '-depth', '8', 'rgba:-', '-background', '#30c040', '-flatten', `${process.env.STORY_DEBUG}/pic-${id}.png`], Buffer.from(sheet.d.buffer));
  console.log(id, w, H);
}
function register(id, use, full, small, layout, method, out) {
  writeFileSync(out + 'asset.json', JSON.stringify({ id, use, scene: 'story', kind: 'image',
    files: { full: { file: 'full.webp', width: full.w, height: full.h }, small: { file: 'small.webp', width: small.w, height: small.h }, ...layout ? { layout: { file: 'layout.json' } } : {} },
    source: { kind: 'original', method, record: 'art/story/README.md' }, license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' } }, null, 2) + '\n');
}
/** 醒來的巨蟹：用票 06 的定稿，戰後站在戰場遠處。 */
function calm() {
  const im = load(`${source}../bosses/crab/final/crab-calm.png`), out = at('../../src/assets/story/crab-calm/');
  bleedColor(im, 215, pad); mkdirSync(out, { recursive: true });
  const full = shrink(im, .66), small = shrink(im, .42);
  saveWebp(out + 'full.webp', full, 86); saveWebp(out + 'small.webp', small, 84);
  register('story/crab-calm', '戰後對話：恢復平靜的巨蟹', full, small, false, '票 06 的巨蟹定稿（失去核心後的平靜樣子），縮小後壓縮', out);
}

const wanted = process.argv.slice(2);
for (const id of Object.keys(pictures)) if (!wanted.length || wanted.includes(id)) build(id);
if (!wanted.length || wanted.includes('crab-calm')) calm();
