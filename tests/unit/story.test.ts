import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { crabBattle } from '../../src/hunt/bosses/crab/battle';
import { dragonBattle } from '../../src/hunt/bosses/dragon/battle';
import { forestBattle } from '../../src/hunt/bosses/forest/battle';
import { frostBattle } from '../../src/hunt/bosses/frost/battle';
import { lavaBattle } from '../../src/hunt/bosses/lava/battle';
import { sandBattle } from '../../src/hunt/bosses/sand/battle';
import { eclipseBattle } from '../../src/hunt/bosses/eclipse/battle';
import { thunderBattle } from '../../src/hunt/bosses/thunder/battle';
import { bindWeb, queueWebTargets } from '../../src/hunt/web-links';
import { stoneBattle } from '../../src/hunt/bosses/stone/battle';
import { bonusAt } from '../../src/hunt/encounter';
import { newCampaign } from '../../src/game/campaign/save';
import { rememberStory, storySeen } from '../../src/game/story/flow';
import { moods } from '../../src/game/portrait/types';
import { people } from '../../src/game/portrait/load';
import { assets, bosses } from '../../src/game/shell/catalog';
import { movingOf, pictures, shot } from '../../src/game/story/picture';
import { along } from '../../src/game/story/sparks';
import { letterMs, lineWidth, restMs, tableau, Teller, typeMs, widthOf } from '../../src/game/story/teller';
import type { PictureLayout, Script } from '../../src/game/story/types';
import { banned, voices } from '../../src/game/story/voices';

const scripts = Object.entries(import.meta.glob<Script>('../../src/game/story/scripts/*/index.ts', { eager: true, import: 'default' })).map(([path, script]) => ({ folder: path.split('/').at(-2)!, script })).flatMap(({ folder, script }) => [{ folder, script }, ...script.then ? [{ folder: script.then.id, script: script.then }] : [], ...script.known ? [{ folder, script: { ...script, ...script.known } }] : []]);
const find = (id: string) => scripts.find(({ folder }) => folder === id)!.script;
/** 每段可以有幾句。 */
const lengths: Record<string, readonly [number, number]> = { prologue: [12, 16], before: [4, 6], after: [2, 4], yukino: [6, 10], yozuki: [6, 10], chapter: [8, 15], ending: [8, 18] };

describe.each(scripts)('劇本 $folder', ({ folder, script }) => {
  it('代號和資料夾同名，場景存在', () => {
    expect(script.id).toBe(folder);
    const set = `src/game/stage/sets/${script.place.set}/set.ts`;
    expect(existsSync(set), set).toBe(true);
    expect(readFileSync(set, 'utf8')).toMatch(new RegExp(`\\b${script.place.shot}: \\{ at:`));
    if (script.extra?.boss) expect([...bosses.keys()]).toContain(script.extra.boss);
    if (script.extra?.image) expect(assets.has(script.extra.image)).toBe(true);
  });
  it('說話的人都有立繪和站位，表情和劇情圖都存在', () => {
    for (const { who, face, react, picture, text } of script.lines) {
      if (who) { expect(people.has(who), text).toBe(true); expect(assets.has('portraits/' + who), text).toBe(true); expect(script.sides[who], text).toBeDefined(); }
      for (const mood of [face, ...Object.values(react ?? {})]) if (mood) expect(moods, text).toContain(mood);
      for (const id of Object.keys(react ?? {})) expect(script.sides[id], text).toBeDefined();
      if (picture) { expect(pictures.has(picture), text).toBe(true); expect(assets.has('story/' + picture), text).toBe(true); }
    }
  });
  it('第一次開口就寫了表情', () => {
    const seen = new Set<string>();
    for (const { who, face, text } of script.lines) if (who && !seen.has(who)) { seen.add(who); expect(face, text).toBeDefined(); }
  });
  it('句數合理，每句在手機上最多兩行，前情也是', () => {
    const [low, high] = lengths[folder.split('-')[0]!]!;
    expect(script.lines.length).toBeGreaterThanOrEqual(low);
    expect(script.lines.length).toBeLessThanOrEqual(high);
    // 行尾標點會提早換行，每行少算兩個字。
    for (const { text } of script.lines) expect(widthOf(text), text).toBeLessThanOrEqual((lineWidth - 2) * 2);
    expect(widthOf(script.recap)).toBeLessThanOrEqual(48);
    expect(script.recap).toMatch(/。$/);
  });
  it('遮住名字也分得出是誰：各說各的話，沒有空話', () => {
    for (const { who, text } of script.lines) {
      for (const word of banned) expect(text).not.toContain(word);
      if (!who || !voices[who]) continue;
      for (const word of voices[who]!.never) expect(text).not.toContain(word);
      for (const [other, voice] of Object.entries(voices)) if (other !== who) for (const word of voice.only) expect(text, `${other} 的口頭禪`).not.toContain(word);
      for (const piece of text.split(/[，。！？、…：]+/)) expect([...piece].length, piece).toBeLessThanOrEqual(voices[who]!.breath);
    }
  });
});

describe('設定', () => {
  it('每段都在，事件和存檔、港口用的名稱一致', () => expect(Object.fromEntries(scripts.map(({ folder, script }) => [folder, script.event]))).toEqual({ prologue: 'prologue', 'before-crab': 'before:crab', 'after-crab': 'after:crab', 'before-stone': 'before:stone', 'after-stone': 'after:stone', 'before-forest': 'before:forest', 'after-forest': 'after:forest', 'before-lava': 'before:lava', 'after-lava': 'after:lava', 'before-frost': 'before:frost', 'after-frost': 'after:frost', 'before-sand': 'before:sand', 'after-sand': 'after:sand', 'before-thunder': 'before:thunder', 'after-thunder': 'after:thunder', 'before-silk': 'before:silk', 'after-silk': 'after:silk', 'before-dragon': 'before:dragon', 'after-dragon': 'after:dragon', 'before-eclipse': 'before:eclipse', 'after-eclipse': 'after:eclipse', yukino: 'join:yukino', yozuki: 'join:yozuki', 'chapter-2': 'chapter:2', 'chapter-3': 'chapter:3', ending: 'ending', 'ending-home': 'ending' }));
  it('序章自動播放大約一分鐘', () => {
    const total = find('prologue').lines.reduce((sum, { text }) => sum + typeMs(text) + restMs(text), 0) / 1000;
    expect(total).toBeGreaterThan(40); expect(total).toBeLessThan(80);
  });
  it('戰前教的打法和規則一致：一招 4 連以上震碎牌陣，囤越多下一招越痛', () => {
    const { lines, recap } = find('before-crab'), said = [...lines.map(({ text }) => text), recap].join('');
    expect([...said.matchAll(/(\d) 連以上/g)].map(([, count]) => count)).toEqual(['4', '4']); expect(said).toContain('囤越多');
    const broken = (depth: number) => crabBattle.hit!({} as never, { depth, cut: false, follow: false } as never);
    expect([broken(3), broken(4)]).toEqual([undefined, { scatter: 10 }]);
    expect(bonusAt(80, 1)).toBeGreaterThan(bonusAt(10, 1));
  });
  it('玄龜戰前教的打法和規則一致：第一對打在岩甲上比較不痛，第二對和追擊更痛', () => {
    const { lines, recap } = find('before-stone'), said = [...lines.map(({ text }) => text), recap].join('');
    for (const word of ['第一對', '第二對', '追擊', '岩甲']) expect(said).toContain(word);
    const percent = (kind: 'first' | 'second' | 'follow') => stoneBattle.bonus!({ form: 0, pairs: [kind === 'first' ? 0 : 1] } as never, 0, kind as never).percent!;
    expect(percent('first')).toBeLessThan(0); expect(percent('second')).toBeGreaterThan(0); expect(percent('follow')).toBeGreaterThan(0);
  });
  it('玄龜戰後夜月現身：看得出她認得碎片，但沒說原因，也接得上她加入時的自我介紹', () => {
    const { lines, recap } = find('after-stone'), said = lines.filter(({ who }) => who === 'yozuki').map(({ text }) => text).join('');
    expect(said).toContain('這裡也有'); expect(said + recap).not.toMatch(/故鄉|[！~～]|認得/);
    expect(lines.at(-1)).toMatchObject({ who: 'chidori' }); expect(lines.at(-1)!.text).toContain('妳是誰');
    expect(find('yozuki').lines[0]!.text).toContain('夜月');
  });
  it('巨鹿戰前教的打法和規則一致：拔種子牠會回血，放到收招自己枯', () => {
    const { lines, recap } = find('before-forest'), said = [...lines.map(({ text }) => text), recap].join('');
    for (const word of ['種子', '補一次血', '先想清楚', '收招', '枯']) expect(said).toContain(word);
    const card = (id: number) => ({ id, color: 0 }), rows = [[card(1), card(2), card(3)]] as Parameters<NonNullable<typeof forestBattle.setup>>[0]['rows'], now = { form: 0, rows, flags: {} } as never;
    forestBattle.setup!(now, () => 0);
    expect(rows[0]!.filter(({ mark }) => mark)).toHaveLength(1);
    expect(forestBattle.hit!(now, { cards: rows[0] } as never)).toEqual({ heal: 2 });
    forestBattle.finish!(now);
    expect(rows[0]!.some(({ mark }) => mark)).toBe(false);
  });
  it('巨鹿戰後：碎片不只一片、有人故意的，接到第二章的三個地方；夜月還沒說她為什麼知道', () => {
    const { lines, recap } = find('after-forest'), said = lines.map(({ text }) => text).join('') + recap;
    for (const word of ['第三塊碎片', '有人', '失控', '火山', '雪原', '遺跡']) expect(said).toContain(word);
    expect(said).not.toMatch(/故鄉|認得/);
  });
  it('炎蜥戰前教的打法和規則一致：炸彈打掉就沒事，留到收招會爆，一排最多扣 2 血', () => {
    const { lines, recap } = find('before-lava'), said = [...lines.map(({ text }) => text), recap].join('');
    for (const word of ['炸彈', '打掉就拆了', '留到收招', '一排最多扣兩滴血', '最多扣 2 血']) expect(said).toContain(word);
    const mark = { icon: '💣', label: '' }, loss = (...marks: boolean[]) => lavaBattle.finish!({ rows: [marks.map((on, id) => on ? { id, color: 0, mark } : { id, color: 0 })] } as never)!.losses;
    expect([loss(false, false), loss(true, false), loss(true, true), loss(true, true, true, true)]).toEqual([[0], [1], [2], [2]]);
  });
  it('炎蜥戰後在火山找到抽核心的機器；先打哪隻都說得通，夜月還沒說她為什麼知道', () => {
    const said = (id: string) => { const { lines, recap } = find(id); return lines.map(({ text }) => text).join('') + recap; };
    for (const word of ['火山', '機器', '抽', '別問我怎麼知道']) expect(said('after-lava')).toContain(word);
    for (const id of ['before-lava', 'after-lava']) expect(said(id), id).not.toMatch(/故鄉|認得|雪原|遺跡|霜狼|沙|第.台|又|也有|上次|沒見過|第一次/);
  });
  it('九尾狐戰前教的打法和規則一致：冰封的牌配不了，靠連消或援護斬破冰', () => {
    const { lines, recap } = find('before-frost'), said = [...lines.map(({ text }) => text), recap].join('');
    for (const word of ['冰住', '連消', '援護斬', '不能直接配']) expect(said).toContain(word);
    const row = [0, 1, 2].map(id => ({ id, color: id })) as { id: number; color: number; mark?: { locked?: boolean } }[];
    frostBattle.setup!({ form: 0, rows: [row] } as never, () => 0);
    expect(row.filter(card => card.mark?.locked)).toHaveLength(1);
  });
  it('九尾狐戰後在雪原找到抽核心的機器；先打哪隻都說得通，也不重複火山說過的話', () => {
    const said = (id: string) => { const { lines, recap } = find(id); return lines.map(({ text }) => text).join('') + recap; };
    for (const word of ['雪原', '機器', '抽']) expect(said('after-frost')).toContain(word);
    for (const id of ['before-frost', 'after-frost']) expect(said(id), id).not.toMatch(/故鄉|認得|火山|遺跡|炎蜥|沙|第.台|又|也有|上次|沒見過|第一次|怎麼知道|左邊那根/);
  });
  it('帝蠍戰前教的打法和規則一致：第一對配完，流沙上的牌往箭頭移一格；選第一對時就看得到移完的樣子', () => {
    const { lines, recap } = find('before-sand'), said = lines.map(({ text }) => text).join('');
    for (const text of [said, recap]) for (const word of ['第一對', '流沙', '箭頭', '移一格', '按住牌']) expect(text).toContain(word);
    const row = Array.from({ length: 8 }, (_, id) => ({ id, color: id % 4 })) as { id: number; color: number; mark?: { icon: string } }[], ctx = { form: 0, rows: [row], pairs: [0], flags: {}, wave: 1, counts: [0], pending: [] };
    sandBattle.setup!(ctx as never, () => .3);
    const on = row.flatMap(({ id, mark }) => mark ? [id] : []), way = row[on[0]!]!.mark!.icon === '→' ? 1 : -1;
    ctx.pairs[0] = 1; sandBattle.afterPair!(ctx as never, 0);
    expect(on.map(id => on.indexOf(ctx.rows[0]!.findIndex(card => card.id === id)))).toEqual(on.map((_, i) => (i + way + on.length) % on.length));
  });
  it('天鵬戰前教的打法和規則一致：全隊一起湊滿顏色就會掉下來，收招再合擊', () => {
    const { lines, recap } = find('before-thunder'), said = lines.map(({ text }) => text).join('');
    for (const word of ['全隊一起', '湊', '顏色', '打下來', '收招']) expect(said).toContain(word);
    for (const word of ['全隊一起', '湊滿', '顏色', '打下來']) expect(recap).toContain(word);
    const ctx = { form: 0, rows: [[], [], [], []], pairs: [0], flags: {} as Record<string, number>, wave: 1, counts: [0, 0, 0, 0, 0], pending: [] };
    thunderBattle.setup!(ctx as never, () => 0);
    (thunderBattle.hit as (at: never) => void)(ctx as never); expect(ctx.flags.grounded).toBe(0); expect(thunderBattle.finish!(ctx as never).teamHit).toBe(0);
    ctx.counts.fill(1); (thunderBattle.hit as (at: never) => void)(ctx as never); expect(ctx.flags.grounded).toBe(1); expect(thunderBattle.finish!(ctx as never).teamHit).toBeGreaterThan(0);
  });
  it('魔狼戰前夜月認出牠，也說清楚天象；打法和規則一致：單數波日蝕火和雷、雙數波月蝕冰和暗', () => {
    const { lines, recap } = find('before-eclipse'), said = lines.map(({ text }) => text).join('');
    expect(lines.filter(({ who }) => who === 'yozuki').map(({ text }) => text).join('')).toMatch(/耳朵.*陪我長大/);
    for (const text of [said, recap]) for (const word of ['日蝕', '火和雷', '月蝕', '冰和暗']) expect(text).toContain(word);
    expect(recap).toContain('每一波');
    const at = (wave: number) => eclipseBattle.stageState!({ wave } as never);
    expect([at(1), at(2), at(3)]).toEqual(['sun', 'moon', 'sun']);
  });
  it('魔狼戰後停在牠安靜下來：不先說結局，也不提這一場是誰出戰', () => {
    const said = (id: string) => { const { lines, recap } = find(id); return lines.map(({ text }) => text).join('') + recap; };
    expect(said('after-eclipse')).toMatch(/項圈.*平穩.*看妳.*我在這裡.*安靜/);
    expect(said('after-eclipse')).not.toMatch(/回家|故鄉|日蝕|結束|黑日/);
    for (const id of ['before-eclipse', 'after-eclipse']) expect(said(id), id).not.toMatch(/上場|出戰|交給我|妳上|讓我/);
  });
  it('天鵬的劇情先打哪隻都說得通：不提蛛后，也不數機器', () => {
    const said = (id: string) => { const { lines, recap } = find(id); return lines.map(({ text }) => text).join('') + recap; };
    for (const word of ['機器', '抽', '黑日']) expect(said('after-thunder')).toContain(word);
    for (const id of ['before-thunder', 'after-thunder']) expect(said(id), id).not.toMatch(/蛛后|絲|第.台|也有一台|上次/);
  });
  it('白龍戰前教的打法和規則一致：滿月以後，兩個人各打出 4 連或追擊才打碎月亮', () => {
    const { lines, recap } = find('before-dragon'), said = lines.map(({ text }) => text).join('');
    for (const text of [said, recap]) for (const word of ['兩個人各打出 4 連或追擊', '打碎']) expect(text).toContain(word);
    const fight = (form: number, ...hits: { seat: number; depth: number; follow?: boolean }[]) => { const ctx = { form, rows: [[], []], flags: { cracks: 0, broken: 0 } } as never; for (const hit of hits) dragonBattle.hit!(ctx, hit as never); return dragonBattle.finish!(ctx).roar; };
    expect(fight(2, { seat: 0, depth: 4 }, { seat: 1, depth: 1, follow: true })).toBe(0);
    expect(fight(2, { seat: 0, depth: 4 }, { seat: 0, depth: 5 })).toBe(3); expect(fight(2, { seat: 0, depth: 3 }, { seat: 1, depth: 4 })).toBe(3);
    expect(fight(1)).toBe(0);
  });
  it('白龍一直在擋黑日，最後也失控；醒來以後黑日露出來，帶到最後一戰但不說是誰', () => {
    const said = (id: string) => { const { lines, recap } = find(id); return lines.map(({ text }) => text).join('') + recap; };
    for (const word of ['擋著黑日', '撐太久']) expect(said('before-dragon')).toContain(word);
    for (const word of ['醒了', '黑日', '狼']) expect(said('after-dragon')).toContain(word);
    expect(said('after-dragon')).not.toMatch(/魔狼|故鄉|認得/);
  });
  it('帝蠍戰後在遺跡找到抽核心的機器；先打哪隻都說得通，也不重複火山和雪原說過的話', () => {
    const said = (id: string) => { const { lines, recap } = find(id); return lines.map(({ text }) => text).join('') + recap; };
    for (const word of ['遺跡', '機器', '抽']) expect(said('after-sand')).toContain(word);
    for (const id of ['before-sand', 'after-sand']) expect(said(id), id).not.toMatch(/故鄉|認得|火山|雪原|炎蜥|九尾狐|第.台|又|也有|上次|沒見過|第一次|怎麼知道|左邊那根|嗡嗡|退後/);
  });
  it('蛛后戰前教的打法和規則一致：消掉連著絲的牌，另一端也會一起消；也說了能幫隊友接出連消', () => {
    const { lines, recap } = find('before-silk'), said = lines.map(({ text }) => text).join('');
    for (const text of [said, recap]) for (const word of ['絲', '連著', '一起消', '隊友', '接出連消']) expect(text).toContain(word);
    const rows = [[0, 1], [2, 3]].map(ids => ids.map(id => ({ id, color: 0 }))), ctx = { rows, pending: [] as number[] };
    bindWeb(ctx as never, 1, [0, 0], [1, 1]);
    const [gone] = rows[0]!.splice(0, 1); queueWebTargets(ctx as never, [gone!]);
    expect(ctx.pending).toEqual([3]);
  });
  it('蛛后戰後在洞窟找到把核心送往黑日的機器；天鵬打過沒有都說得通，也不重複前面說過的話', () => {
    const said = (id: string) => { const { lines, recap } = find(id); return lines.map(({ text }) => text).join('') + recap; };
    for (const word of ['機器', '核心', '黑日']) expect(said('after-silk')).toContain(word);
    for (const id of ['before-silk', 'after-silk']) expect(said(id), id).not.toMatch(/故鄉|認得|火山|雪原|遺跡|天鵬|山頂|雷|第.台|又|也有|上次|沒見過|第一次|怎麼知道|左邊那根|嗡嗡|退後|趕時間/);
  });
  it('第二章開場：同一批人下的手，三個地方先去哪都可以；夜月還沒說她為什麼知道', () => {
    const { lines, recap } = find('chapter-2'), said = lines.map(({ text }) => text).join('');
    for (const text of [said, recap]) for (const word of ['火山', '雪原', '遺跡', '先去哪']) expect(text).toContain(word);
    expect(said).toContain('是一群'); expect(said + recap).not.toMatch(/故鄉|機器|黑日|先去雪原|再去/);
  });
  it('第二章收尾：夜月承認毀掉她故鄉的是同一批人；不提三隻的先後，接到黑日和第三章的兩個地方', () => {
    const { lines, recap } = find('chapter-3'), said = lines.map(({ text }) => text).join('');
    expect(said).toMatch(/那三台機器.*我家是一顆星星.*毀掉閣下故鄉的.*是同一批人？同一批人。/);
    expect(lines[lines.findIndex(({ text }) => text.includes('是同一批人？')) + 1]!.who).toBe('yozuki');
    for (const word of ['毀掉夜月故鄉', '同一批人', '黑日']) expect(recap).toContain(word);
    expect(said).toMatch(/黑日.*山頂和地底.*挑一個/);
    // 三隻的順序由玩家選，也還不知道那隻狼。
    expect(said + recap).not.toMatch(/炎蜥|九尾狐|帝蠍|剛才|上一|火山|雪原|遺跡|狼/);
  });
  it('結局交代日蝕、魔狼、那群人、殘留能量復發、夜月的去留；略過的人看前情也知道', () => {
    const first = find('ending'), home = first.then!, said = [...first.lines, ...home.lines].map(({ text }) => text).join('');
    for (const word of ['黑日……裂開了', '太陽出來了', '額頭輕輕靠上夜月的額頭', '不會走散了', '那群人', '把機器拆光', '把偷的光還回去', '殘留能量', '復發', '是我家', '不走', '雲全散了']) expect(said).toContain(word);
    expect(home.recap).toBe(first.recap);
    for (const word of ['日蝕結束', '狼回到夜月身邊', '留下來', '殘留能量', '復發']) expect(first.recap).toContain(word);
    // 黑日的天色在對話中放晴，兩幕都是。
    expect([first, home].map(script => [script.place.phase, tableau(script, 99).sky])).toEqual([[2, 0], [2, 4]]);
    expect(said + first.recap).not.toMatch(/上場|出戰/);
  });
  it('巨蟹是被叫醒，不是被殺掉', () => {
    const all = scripts.flatMap(({ script }) => script.lines.map(({ text }) => text)).join('');
    expect(all).toContain('牠不是變壞'); expect(all).toContain('守了一輩子海岸'); expect(all).toContain('醒了');
  });
  it('夜月話少、毒舌、有所隱瞞：不驚嘆、不道謝，問起碎片就岔開，前情也沒說破', () => {
    const { lines, recap } = find('yozuki'), said = lines.filter(({ who }) => who === 'yozuki').map(({ text }) => text).join('');
    expect(said).not.toMatch(/[！~～]|哈|抱歉|謝謝/);
    for (const piece of said.split(/[，。！？、…：]+/)) expect([...piece].length, piece).toBeLessThanOrEqual(10);
    expect(said).toContain('不認得。……別直接用手摸'); expect(recap).toContain('不肯說');
    // 她從哪裡來、為什麼認得，要到第二章結束才說
    expect(lines.map(({ text }) => text).join('') + recap).not.toContain('故鄉');
  });
});

describe('說話的節奏', () => {
  const script: Script = { ...find('before-crab'), lines: [{ who: 'chidori', face: 'happy', text: '一二三。四五' }, { who: 'homura', face: 'sad', react: { chidori: 'angry' }, text: '六七' }, { picture: 'town', text: '八' }] };
  it('點一下整句出來，再點一下才換下一句', () => {
    const teller = new Teller(script);
    teller.advance(letterMs * 2 + 1);
    expect([teller.phase, teller.shown]).toEqual(['typing', 2]);
    teller.tap();
    expect([teller.phase, teller.shown, teller.index]).toEqual(['waiting', 6, 0]);
    teller.tap();
    expect([teller.phase, teller.shown, teller.index]).toEqual(['typing', 0, 1]);
  });
  it('句號後面停一下', () => {
    const teller = new Teller(script);
    teller.advance(letterMs * 5 + 1);
    expect(teller.shown).toBe(4);
    teller.advance(typeMs('一二三。四五'));
    expect(teller.phase).toBe('waiting');
  });
  it('沒開自動就一直等；開了自動會自己走到底', () => {
    const teller = new Teller(script);
    for (let i = 0; i < 400; i++) teller.advance(50);
    expect([teller.index, teller.phase]).toEqual([0, 'waiting']);
    teller.auto = true;
    for (let i = 0; i < 400; i++) teller.advance(50);
    expect([teller.phase, teller.skipped]).toEqual(['done', false]);
  });
  it('寫了 hold 的句子，自動播放時多停那幾秒；用點的不受影響', () => {
    const [line] = script.lines, wait = (hold?: number) => { const teller = new Teller({ ...script, lines: [{ ...line!, hold }, line!] }); teller.auto = true; teller.tap(); let ms = 0; while (!teller.index) { teller.advance(50); ms += 50; } return ms; };
    expect(wait(2) - wait()).toBe(2000);
    const teller = new Teller({ ...script, lines: [{ ...line!, hold: 9 }, line!] }); teller.tap(); teller.tap(); expect(teller.index).toBe(1);
  });
  it('略過先看前情，再按一次才結束；結束後怎麼按都不動', () => {
    const teller = new Teller(script);
    teller.skip();
    teller.advance(60_000);
    expect([teller.phase, teller.skipped]).toEqual(['recap', true]);
    teller.tap();
    expect(teller.phase).toBe('done');
    teller.tap(); teller.skip(); teller.advance(9999);
    expect([teller.phase, teller.index]).toEqual(['done', 0]);
  });
  it('減少動態時整句直接出來', () => {
    const teller = new Teller(script, true);
    expect([teller.phase, teller.shown]).toEqual(['waiting', 6]);
    teller.tap();
    expect([teller.phase, teller.shown]).toEqual(['waiting', 2]);
  });
  it('從中間開始，畫面和一路看過來相同', () => {
    expect(tableau(script, 1)).toEqual({ picture: null, sky: 0, speaker: 'homura', cast: new Map([['chidori', { side: 'left', mood: 'angry' }], ['homura', { side: 'right', mood: 'sad' }]]) });
    expect(tableau(script, 2)).toMatchObject({ picture: 'town', speaker: null });
    expect(new Teller(script, false, 99).index).toBe(2);
    expect(new Teller(script, false, Number.NaN).index).toBe(0);
  });
  it('對話中可以換天色，之後維持到下一次；跳到中間也對', () => {
    const turning: Script = { ...script, lines: [{ text: '一' }, { text: '二', sky: 3 }, { text: '三' }] };
    expect([0, 1, 2].map(index => tableau(turning, index).sky)).toEqual([0, 3, 3]);
    expect(tableau({ ...turning, place: { ...turning.place, phase: undefined } }, 0).sky).toBeNull();
  });
  it('一邊只站一個人', () => {
    const crowd: Script = { ...script, sides: { chidori: 'left', yukino: 'left' }, lines: [{ who: 'chidori', text: '一' }, { who: 'yukino', text: '二' }] };
    expect([...tableau(crowd, 1).cast.keys()]).toEqual(['yukino']);
  });
});

describe('劇情圖', () => {
  const views = [[844, 390, 1], [1280, 720, 1.5166], [667, 375, 1], [1024, 768, 1.2133], [932, 430, 1.1026]] as const;
  it.each([...pictures.values()])('$id：每一層都有寫怎麼動，鏡頭一直在走但不會露出圖的邊緣', def => {
    const layout: PictureLayout = JSON.parse(readFileSync(`src/assets/story/${def.id}/layout.json`, 'utf8'));
    // 切成好幾塊的層共用一份，代號是 `<代號>-<編號>`。
    for (const { id } of layout.layers) expect(movingOf(def, id), id).toBeDefined();
    for (const moving of def.layers) expect(layout.layers.some(({ id }) => movingOf(def, id) === moving), moving.id).toBe(true);
    for (const [width, height, unit] of views) {
      const view = { width, height, unit, floor: height - 110 * unit }, at = (time: number) => shot(def, layout.size, view, time);
      for (const time of [0, 3, 8, 30]) {
        const { left, top, scale } = at(time);
        expect(left).toBeGreaterThanOrEqual(0); expect(top).toBeGreaterThanOrEqual(0);
        expect(left + width / scale).toBeLessThanOrEqual(layout.size[0] + .01); expect(top + height / scale).toBeLessThanOrEqual(layout.size[1] + .01);
        // 沒畫完的下半身，切口一定在對話框（高 96）後面。
        if (def.end) { const cut = (def.end - top) * scale; expect(cut).toBeGreaterThan(view.floor + 8); expect(cut).toBeLessThan(view.floor + 96 * unit); }
      }
      expect(at(6).scale).toBeGreaterThan(at(0).scale * 1.01);
    }
  });
});

describe('結局的圖', () => {
  const shown = (script: Script) => script.lines.flatMap((_, i) => { const { picture } = tableau(script, i); return picture ? [[i + 1, picture]] : []; });
  it('圖蓋住的句子剛好是那一段，接著的對話回到場景', () => {
    const first = find('ending'), home = first.then!;
    expect(shown(find('chapter-3'))).toEqual([[3, 'homeworld'], [4, 'homeworld'], [5, 'homeworld']]);
    expect(shown(first)).toEqual([[2, 'blackout-end'], [3, 'blackout-end'], [4, 'blackout-end'], [7, 'reunion'], [8, 'reunion'], [9, 'reunion']]);
    expect(shown(home)).toEqual([[2, 'blockade'], [3, 'blockade'], [17, 'departure']]);
    expect(home.lines.filter(({ text }) => text.startsWith('報告。')).map(({ text }) => text)).toEqual(['報告。那群人搭船想逃，全被巨蟹堵在外海。', '報告。今天沒有風。']);
  });
  it('說到「本來不是」才推近，收掉圖就取消；寫了推近的圖都有推近的位置', () => {
    const script = find('chapter-3'), near = script.lines.flatMap(({ text }, i) => tableau(script, i).close ? [text] : []);
    expect(near).toEqual(['……本來不是。']); expect(pictures.get('homeworld')!.close!.zoom).toBeGreaterThan(pictures.get('homeworld')!.to.zoom);
    for (const one of [find('ending'), find('ending').then!, script]) for (const [i, { close }] of one.lines.entries()) if (close) expect(pictures.get(tableau(one, i).picture!)?.close).toBeTruthy();
  });
  it('大小和序章的三張差不多', () => {
    const bytes = (id: string, size: string) => readFileSync(`src/assets/story/${id}/${size}.webp`).length, old = ['town', 'rampage', 'team'];
    for (const size of ['full', 'small']) for (const id of ['homeworld', 'blackout-end', 'reunion', 'blockade', 'departure']) expect(bytes(id, size), id).toBeLessThanOrEqual(Math.max(...old.map(one => bytes(one, size))));
  });
  it('流動的光點沿著線走，從頭到尾都在線上', () => {
    const walk = along([[0, 0], [100, 0], [100, 100]]);
    expect(walk(0)).toEqual([0, 0]); expect(walk(1)).toEqual([100, 100]); expect(walk(.5)).toEqual([100, 0]);
    for (const { streams = [] } of pictures.values()) for (const { path } of streams) for (let k = 0; k <= 1; k += .05) for (const value of along(path)(k)) { expect(value).toBeGreaterThan(0); expect(value).toBeLessThan(1672); }
  });
});

describe('看過的紀錄', () => {
  const book = () => { let save = newCampaign(), writes = 0; return { get save() { return save; }, get writes() { return writes; }, update(change: (now: typeof save) => { save: typeof save }) { writes++; const result = change(save); save = result.save; return { result, problem: null }; } }; };
  it('記一次，重播不會再寫', () => {
    const campaign = book();
    expect(storySeen('before:crab', campaign as never)).toBe(false);
    for (let i = 0; i < 3; i++) rememberStory('before:crab', campaign as never);
    expect(campaign.save.story.filter(id => id === 'before:crab')).toHaveLength(1);
    expect(campaign.writes).toBe(1);
  });
});

it('每張立繪都有動作資料，每份動作資料都有立繪', () => {
  expect(readdirSync('src/assets/portraits').sort()).toEqual([...people.keys()].sort());
});
