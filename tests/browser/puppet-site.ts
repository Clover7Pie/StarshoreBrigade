import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { patientTest } from './drawing';
import { rehearsal, test as shell } from './shell-site';

export { arrived, expect, stats } from './shell-site';

/** 含角色檢視頁的建置。和其他測試用的站分開，才能同時確認一般建置裡沒有這一頁。 */
export const test = patientTest(shell.extend<{}, { site: string }>({
  site: [async ({}, use) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-puppet-')), names = ['VITE_PUPPET_VIEWER'] as const, before = names.map(name => process.env[name]);
    for (const name of names) process.env[name] = '1';
    try { await build({ logLevel: 'error', build: { outDir }, define: rehearsal }); } finally { names.forEach((name, i) => { if (before[i] === undefined) delete process.env[name]; else process.env[name] = before[i]; }); }
    const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
    try { await use(server.resolvedUrls!.local[0]! + '?debug&puppet=chidori'); } finally { await server.close(); await rm(outDir, { recursive: true, force: true }); }
  }, { scope: 'worker', timeout: 60_000 }],
}));
