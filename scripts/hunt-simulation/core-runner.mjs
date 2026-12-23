import * as runner from './runner.mjs';

// 用同一套模擬器跑新戰鬥核心。介面和 runner.mjs 相同，基準比對可以直接替換。
export const buildSimulation = () => runner.buildSimulation('core');
export const createSimulator = async compiled => runner.createSimulator(compiled ?? await buildSimulation());
