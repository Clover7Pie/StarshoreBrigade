import { beforeAll, describe, expect, test } from 'vitest';
import { auditRecords, checkBaseline, compareBaseline, hashFrozen, loadEngine, readManifest, readRecords } from '../../scripts/hunt-simulation/baseline.mjs';
import { inputOf, packResult } from '../../scripts/hunt-simulation/baseline-format.mjs';

// 舊版打法基準：重寫戰鬥核心時，證明規則、數值、首領機制和出手先後都沒有變。
// 對不上時先看訊息指出的局、波次與指令，不要重錄基準。單獨重跑用
// npm run test:hunt-sim -- --baseline
let records, manifest;
beforeAll(async () => { [records, manifest] = await Promise.all([readRecords(), readManifest()]); });
const group = name => records.filter(record => record.id.startsWith(name + '/'));
const seatsOf = list => list.flatMap(record => inputOf(record).team);
// 只用兩個執行緒，同時在跑的其他測試檔才不會被拖到逾時。雲端較慢，時限留寬一點。
const jobs = 2, limit = 120_000;

describe('與舊版逐局比對', () => {
  test('目前的戰鬥和基準完全相同', async () => {
    const result = await checkBaseline({ records, manifest, jobs });
    expect(result.difference?.text ?? '').toBe('');
    expect(result.different).toEqual([]);
    expect(result.problems).toEqual([]);
    expect(result.games).toBe(manifest.games);
  }, limit);

  // 凍結版不會變動，平常抽五分之一。全部重跑用 npm run test:hunt-sim -- --baseline --engine frozen
  test('凍結的舊版重跑後和基準完全相同', async () => {
    const result = await compareBaseline({ engine: 'frozen', jobs, records: records.filter((_, i) => i % 5 === 0) });
    expect(result.difference?.text ?? '').toBe('');
    expect(result.different).toEqual([]);
  }, limit);

  test('凍結的舊版沒有被改過', async () => {
    expect(await hashFrozen()).toEqual(manifest.frozen);
  });
});

describe('基準涵蓋的範圍', () => {
  test('十隻首領、1 到 4 人各有 10 個種子，全部以完整演出錄製', () => {
    const seeds = new Map();
    for (const record of group('matrix')) {
      const { boss, team, seed } = inputOf(record), key = boss + team.length;
      seeds.set(key, (seeds.get(key) ?? new Set()).add(seed));
    }
    expect(seeds.size).toBe(40);
    for (const list of seeds.values()) expect(list.size).toBeGreaterThanOrEqual(10);
    expect(new Set(records.map(record => record.input.effects))).toEqual(new Set(['full']));
    expect(new Set(records.map(record => record.id)).size).toBe(records.length);
    expect(records.filter(record => !['win', 'loss'].includes(record.status) || record.reward.errors)).toEqual([]);
  });

  test('每把劍配每種被動都上場過，四種作戰風格都有', () => {
    const seats = seatsOf(group('loadouts'));
    expect(new Set(seats.map(seat => seat.weapon + seat.passive)).size).toBe(11 * 10);
    expect(new Set(seatsOf(records).map(seat => seat.style)).size).toBe(4);
  });

  test('手動操作、援護斬、保留第二對與重試這波都真的發生過', () => {
    const { manual, aid, continue: kept, retry } = manifest.coverage;
    for (const kind of ['配對', '主動技', '護符', '援護斬', '繼續配對', '收招', '追擊']) {
      expect(manual['手動 ' + kind], kind).toBeGreaterThan(0);
    }
    expect(aid['手動 援護斬']).toBeGreaterThanOrEqual(group('aid').length);
    expect(kept['保留的第二對打出']).toBeGreaterThanOrEqual(2 * group('continue').length);
    expect(retry['重試這波']).toBeGreaterThanOrEqual(group('retry').length);
    expect(retry['重試 結果與前一次不同']).toBeGreaterThan(0);
    expect(retry['重試 倒下後全員存活']).toBeGreaterThanOrEqual(10);
  });

  test('不該成立的指令在各種時機都試過，全部被拒絕，戰況也沒變', () => {
    const { reject } = manifest.coverage;
    for (const reason of ['條件不符', '正在出招', '已收招', '電腦席位', '波次已結算']) {
      expect(reject['試錯 ' + reason + ' 拒絕'], reason).toBeGreaterThan(100);
    }
    for (const kind of ['配對', '主動技', '護符', '援護斬', '繼續配對', '收招', '無牌可配收招']) {
      expect(reject['試錯 ' + kind + ' 拒絕'], kind).toBeGreaterThan(100);
    }
    expect(Object.keys(reject).filter(key => key.startsWith('試錯') && !key.endsWith('拒絕'))).toEqual([]);
  });

  test('戰鬥中換手與沒有可配的牌時收招都真的發生過', () => {
    const { handover, stranded } = manifest.coverage;
    expect(group('handover').length).toBeGreaterThanOrEqual(20);
    for (const key of ['換成手動', '交給電腦', '同一席來回', '之後由玩家出招', '之後由電腦出招', '有人正在出招時']) {
      expect(handover['換手 ' + key], key).toBeGreaterThanOrEqual(20);
    }
    expect(stranded['無牌可配時手動收招']).toBeGreaterThanOrEqual(group('stranded').length);
  });

  test('紀錄少一行、多一行或編號重複都不算通過', async () => {
    const only = 'stranded/', list = group('stranded'), lost = list[3].id;
    const missing = await checkBaseline({ only, manifest, jobs, records: list.filter(record => record.id !== lost) });
    expect(missing.different).toEqual([]);
    expect(missing).toMatchObject({ ok: false, problems: ['stranded　缺少 1 局　' + lost] });
    expect(auditRecords([...list, list[0]], manifest, ['stranded'])).toEqual(['stranded　重複 1 局　' + list[0].id]);
    expect(auditRecords([...list, { ...list[0], id: 'stranded/new' }], manifest, ['stranded'])).toEqual(['stranded　多出 1 局　stranded/new']);
    expect(auditRecords(records, manifest)).toEqual([]);
    expect(auditRecords(records.slice(1), manifest)).toHaveLength(1);
  }, limit);
});

describe('改動一定會被發現', () => {
  let frozen, compiled;
  beforeAll(async () => {
    const engine = await loadEngine('frozen');
    compiled = await engine.buildSimulation();
    frozen = await engine.createSimulator(compiled);
  });
  // 只改記憶體裡打包好的凍結版，不動任何檔案。
  const compareAltered = (pattern, to, list) => {
    expect(compiled.logic.match(new RegExp(pattern, 'g')), '應該剛好一處　' + pattern).toHaveLength(1);
    const logic = compiled.logic.replace(pattern, to);
    return compareBaseline({ engine: 'frozen', compiled: { ...compiled, logic }, records: list, jobs });
  };

  test('首領血量多 1 點，指出第一局第一波出招前就不同', async () => {
    const result = await compareAltered(/\[204,162,114,60,0\]/, '[205,162,114,60,0]', group('matrix').slice(0, 60));
    expect(result.different).toHaveLength(60);
    expect(result.difference).toMatchObject({ id: 'matrix/crab/1p/1', wave: 1, command: 0 });
    expect(result.difference.fields).toEqual(['首領血量']);
    expect(result.difference.text).toMatch(/第 1 波[^]*出招前就不同[^]*首領血量　基準 211　目前 212/);
  }, limit);

  test('只改一隻首領的血量，只有牠的局不同', async () => {
    const list = records.filter(record => record.input.team.length === 2 && record.id.startsWith('matrix/'));
    const result = await compareAltered(/\[7,6,0\]/, '[8,6,0]', list);
    expect(result.different).toEqual(list.filter(record => record.input.boss === 'crab').map(record => record.id));
  }, limit);

  test('追擊被動多 1 點，指出是哪一波、第幾道指令之後', async () => {
    const result = await compareAltered(/followUp:3/, 'followUp:4', group('loadouts'));
    expect(result.different.length).toBeGreaterThan(0);
    const { id, wave, command, fields, text } = result.difference;
    expect(id).toBe(result.different[0]);
    expect(wave).toBeGreaterThan(0);
    expect(command).toBeGreaterThan(0);
    // 護符守住後會接著追擊，紀錄裡算同一道指令。
    const seat = text.match(/第 \d+ 道（(\dP) (?:追擊|護符)）之後的結果不同[^]*首領血量　基準 \d+　目前 \d+/)?.[1];
    expect(fields).toContain(seat + ' 威力');
  }, limit);

  test('電腦思考時間改變，出手先後不同時會指出來', async () => {
    const result = await compareAltered(/580\+55\*/, '580+95*', group('matrix').slice(20, 40));
    expect(result.different.length).toBeGreaterThan(0);
    expect(result.difference.text).toContain('時間（毫秒）');
  }, limit);

  test('重試時沒有還原首領補牌的進度，重試的局會不同', async () => {
    const result = await compareAltered(/restore\(\)\{\w+=0,/, 'restore(){', group('retry'));
    expect(result.different.length).toBeGreaterThan(0);
  }, limit);

  test('首領牌堆只是順序相反，也指得出來', async () => {
    const result = await compareAltered(/(rivalCards:\w+\.left\.slice\(\))/, '$1.reverse()', group('matrix').slice(20, 60));
    expect(result.different.length).toBeGreaterThan(0);
    expect(result.difference).toMatchObject({ wave: 1, command: 0, fields: ['首領牌堆'] });
  }, limit);

  test('夜月的吸血累積多 1 點，也指得出來', async () => {
    const result = await compareAltered(/progress:(\w+)%15/, 'progress:($1+1)%15', group('matrix').slice(0, 40));
    expect(result.different.length).toBeGreaterThan(0);
    expect(result.difference.fields).toEqual([expect.stringMatching(/^\dP 吸血累積$/)]);
  }, limit);

  test('蛛絲的編號不同，也指得出是哪張牌', async () => {
    const list = group('matrix').filter(record => record.input.boss === 'silk');
    const result = await compareAltered(/(\w\.mark=\{icon:\w,label:\w,)link:(\w)(\},\w\.mark=\{icon:\w,label:\w,)link:\2\}/,
      '$1link:$2+4$3link:$2+4}', list);
    expect(result.different).toHaveLength(list.length);
    expect(result.difference.fields[0]).toMatch(/^\dP 牌的身分與標記 第 \d+ 張 mark link$/);
  }, limit);

  test.each([
    ['收招', /(\w)\.state===`offer`\|\|\1\.state===`free`&&\w+\(\1\)/, '$1.state===`offer`||$1.state===`free`'],
    ['護符', /(\w)\.left===0\|\|\1\.left===1&&\w+\(\1\)<=\w+/, '$1.left<3'],
    ['繼續配對', /(\w)\.left===1&&!\1\.continuing&&\w+\(\1\)/, '$1.left===1&&!$1.continuing'],
  ])('放寬%s的條件，原本被拒絕的指令成立就會發現', async (kind, pattern, to) => {
    const result = await compareAltered(pattern, to, group('reject'));
    expect(result.different.length).toBeGreaterThan(0);
    expect(result.difference.text).toMatch(new RegExp('試「\\dP ' + kind + '」，基準拒絕、目前接受'));
  }, limit);

  // 換掉一席的配裝後結果必須不同，否則等於沒錄到它的效果。
  // 完整狀態的摘要含有風格名稱，換了一定不同，所以只看出招、結算與勝負。
  const shown = ({ events, status }) => JSON.stringify([status, events.map(event => event.replace(/[ |]\S{5}$/, ''))]);
  const noticed = async (list, change) => {
    for (const record of list) {
      const input = inputOf(record), team = input.team.map(change);
      if (JSON.stringify(team) === JSON.stringify(input.team)) continue;
      const result = await frozen.run({ ...input, team }, { trace: false, events: true });
      if (shown(packResult(record.id, result)) !== shown(record)) return true;
    }
    return false;
  };

  test('拿掉任何一種被動、任何一把劍或任何一種風格，都和基準不同', async () => {
    const { passiveIds, swords, cpuStyles } = frozen.catalog;
    const missed = [];
    const check = async (name, list, change) => { if (!await noticed(list, change)) missed.push(name); };
    for (const id of passiveIds) {
      await check('被動 ' + id, group('loadouts'), seat => seat.passive === id ? { ...seat, passive: null } : seat);
    }
    for (const id of Object.keys(swords)) if (id !== 'basic') {
      await check('劍 ' + id, group('loadouts'), seat => seat.weapon === id ? { ...seat, weapon: 'basic' } : seat);
    }
    for (const id of Object.keys(cpuStyles)) if (id !== 'balanced') {
      await check('風格 ' + id, group('styles'), seat => seat.style === id ? { ...seat, style: 'balanced' } : seat);
    }
    expect(missed).toEqual([]);
  }, limit);
});
