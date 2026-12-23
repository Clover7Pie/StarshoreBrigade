import { parentPort, workerData } from 'node:worker_threads';
import { firstDifference, inputOf, packResult, tally } from './baseline-format.mjs';

const { createSimulator } = await import(workerData.runner);
const simulator = await createSimulator(workerData.compiled);
let explained = false;
for (const [index, item] of workerData.items) {
  const result = await simulator.run(item.events ? inputOf(item) : item.input, { trace: false, events: true });
  const record = packResult(item.id, result), counts = tally(result, simulator.catalog);
  if (!item.events) {
    parentPort.postMessage({ index, record, counts });
    continue;
  }
  const at = firstDifference(item, record);
  // 只有每個執行緒的第一個差異帶完整內容，全部對不上時才不會塞滿記憶體。
  const detail = at < 0 || explained ? null : { events: result.events, status: result.status, wave: result.wave, reward: result.reward };
  if (detail) explained = true;
  parentPort.postMessage({ index, counts, at, detail });
}
