import { parentPort, workerData } from 'node:worker_threads';
import { createSimulator } from './runner.mjs';

const simulator = await createSimulator(workerData.compiled);
for (const [index, input] of workerData.cases) {
  const result = await simulator.run(input, { trace: workerData.trace });
  parentPort.postMessage({ index, result });
}
