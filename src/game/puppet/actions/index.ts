// 加動作：在這個資料夾新增一個檔案就好，檔名就是代號，不必改這裡。
import { Action } from '../action';
import type { ActionSpec } from '../types';

export const actions: ReadonlyMap<string, Action> = new Map(Object.entries(import.meta.glob<ActionSpec>(['./*.ts', '!./index.ts'], { eager: true, import: 'default' }))
  .map(([path, spec]) => { const id = path.slice(2, -3); return [id, new Action(id, spec)]; }));
for (const { id, spec } of actions.values()) if (spec.next && !actions.has(spec.next)) throw Error(`動作 ${id} 播完要接的「${spec.next}」不存在`);
