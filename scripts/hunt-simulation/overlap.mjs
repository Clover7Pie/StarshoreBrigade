import { readFile } from 'node:fs/promises';
import { firstDifference, inputOf, packResult } from './baseline-format.mjs';

// 舊戰鬥頁錄下的對照局，錄法和來源見 record-overlap.mjs。第一行是來源，之後一局一行。
export const overlapFile = new URL('../../tests/fixtures/battle-baseline/overlap.jsonl', import.meta.url);

export async function readOverlap() {
  const [source, ...records] = (await readFile(overlapFile, 'utf8')).trim().split('\n').map(line => JSON.parse(line));
  return { source, records };
}

// 把錄下的指令交給受測版本重打，逐個事件比對。
export async function compareOverlap({ core, records }) {
  const coverage = {}, differences = [];
  for (const record of records) {
    const input = inputOf(record), actual = packResult(record.id, await core.run(input, { events: true }));
    for (const { kind, when } of input.actions) coverage[kind + ' ' + when] = (coverage[kind + ' ' + when] ?? 0) + 1;
    coverage[record.status] = (coverage[record.status] ?? 0) + 1;
    const at = firstDifference(record, actual);
    if (at >= 0) differences.push([record.id + '　第 ' + (at + 1) + ' 個事件不同',
      '  舊版　' + (record.events[at] ?? record.status + ' ' + record.wave + ' ' + JSON.stringify(record.reward)),
      '  目前　' + (actual.events[at] ?? actual.status + ' ' + actual.wave + ' ' + JSON.stringify(actual.reward))].join('\n'));
  }
  return { games: records.length, differences, coverage };
}
