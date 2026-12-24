// 首領對位資料的檢查：缺什麼、在哪個檔案，用中文列出來。不讀圖的內容，單元測試也直接用這份。
const numbers = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const line = (v) => Array.isArray(v) && v.length >= 3 && v.every((p) => numbers(p, 2));

/** files：{ boss, parts, stages } 三份資料的檔名；exists(路徑) 查原始大圖在不在。 */
export function bossProblems(files, { boss: B, parts: P, stages: S }, exists = () => true) {
  const list = [], need = (file, ok, what) => { if (!ok) list.push(`${files[file]}：${what}`); return ok; };
  const picture = (path, what) => need('boss', exists(path), `找不到${what}的圖檔 ${path}`);
  need('boss', B.name, '沒有填 name（首領名字）');
  need('parts', numbers(P.canvas, 2), '缺 canvas（定稿圖的寬高）');
  if (need('boss', B.base, '沒有填 base（本體定稿圖）')) picture(`${B.folder}/${B.base}`, '本體定稿');
  for (const [k, path] of Object.entries(B.sheets ?? {})) picture(`${B.folder}/${path}`, `附加零件「${k}」`);
  const ids = new Set((P.parts ?? []).map(({ id }) => id));
  need('parts', ids.size, '沒有任何零件');
  for (const p of P.parts ?? []) {
    need('parts', numbers(p.box, 4), `「${p.id}」缺 box（零件左上角與寬高）`);
    need('parts', numbers(p.pivot, 2), `「${p.id}」缺 pivot（關節位置）`);
    need('parts', Number.isFinite(p.z), `「${p.id}」缺 z（上下層順序）`);
    need('parts', p.parent === null || ids.has(p.parent), `「${p.id}」接在不存在的零件「${p.parent}」`);
    picture(`${B.folder}/${B.parts}/${p.id}.png`, `零件「${p.name ?? p.id}」`);
  }
  for (const k of ['sockets', 'flats', 'extend', 'erase', 'blot']) for (const id of Object.keys(B[k] ?? {})) need('boss', ids.has(id), `${k} 的「${id}」不是零件`);
  for (const [id, poly] of Object.entries(B.extend ?? {})) need('boss', line(poly), `extend「${id}」要有至少 3 個點`);
  for (const k of ['erase', 'blot']) for (const [id, polys] of Object.entries(B[k] ?? {})) need('boss', Array.isArray(polys) && polys.every(line), `${k}「${id}」是一組範圍，每個範圍要有至少 3 個點`);
  for (const c of B.covers ?? []) need('boss', ids.has(c.from) && ids.has(c.above) && line(c.poly) && c.feather > 0, `covers「${c.id}」要有 from、above（零件代號）、feather（邊緣淡出幾像素，大於 0）和至少 3 個點`);
  for (const [id, q] of Object.entries(B.pieces ?? {})) need('boss', B.sheets?.[q.sheet] && numbers(q.box, 4), `附加零件「${id}」要有 sheet 和 box`);
  need('stages', S.stages?.length === 4, `要有四個階段，現在是 ${S.stages?.length ?? 0} 個`);
  for (const st of S.stages ?? []) {
    need('stages', numbers(st.grade, 3) && numbers(st.glow, 2), `第 ${st.id} 階缺 grade（明度、飽和、偏紫）或 glow（亮度、光暈）`);
    for (const k of ['behind', 'crack', 'front']) for (const q of st[k] ?? []) {
      const piece = B.pieces?.[q.p], where = `第 ${st.id} 階 ${k} 的「${q.p}」`;
      if (!need('stages', piece, `${where}在 ${files.boss} 的 pieces 裡找不到`)) continue;
      need('stages', numbers(q.at, 2) && q.scale > 0, `${where}缺 at 或 scale`);
      need('stages', piece.water || ids.has(q.on), `${where}沒有寫 on（跟著哪個零件動）`);
    }
  }
  return list;
}

/** 特效圖集的設定（show.json）有沒有缺。 */
export function showProblems(file, S, exists = () => true) {
  const list = [], need = (ok, what) => { if (!ok) list.push(`${file}：${what}`); return ok; };
  need(S.name, '沒有填 name（首領名字）');
  for (const [k, path] of Object.entries(S.sheets ?? {})) need(exists(`${S.folder}/${path}`), `找不到特效圖「${k}」${S.folder}/${path}`);
  need(Object.keys(S.pieces ?? {}).length, '沒有任何特效（pieces）');
  for (const [id, q] of Object.entries(S.pieces ?? {})) {
    need(S.sheets?.[q.sheet] && numbers(q.box, 4), `「${id}」要有 sheet 和 box`);
    need(numbers(q.pivot, 2) && q.pivot.every((v) => v >= 0 && v <= 1), `「${id}」要有 pivot（對準點，0～1）`);
    need(q.density === undefined || q.density > 0, `「${id}」的 density 要大於 0`);
  }
  if (S.calm) {
    need(exists(`${S.folder}/${S.calm.file}`), `找不到平靜的樣子 ${S.folder}/${S.calm.file}`);
    for (const [i, lid] of (S.calm.lids ?? []).entries()) need(numbers(lid.at, 2) && numbers(lid.radius, 2), `第 ${i + 1} 個眼皮要有 at 和 radius`);
  }
  return list;
}
