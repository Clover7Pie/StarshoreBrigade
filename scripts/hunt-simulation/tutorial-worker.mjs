import { createContext, Script } from 'node:vm';
import { parentPort, workerData } from 'node:worker_threads';
import { loadCore } from './core-host.mjs';
import { judge } from './tutorial-pilots.mjs';

const { compiled, from, to, step } = workerData, core = loadCore(compiled.logic), context = createContext();
new Script(compiled.catalogCode).runInContext(context);
for (let seed = from; seed < to; seed += step) parentPort.postMessage({ seed, found: judge(core, context.HuntCatalog, seed) });
