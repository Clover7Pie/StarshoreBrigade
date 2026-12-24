import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { test as shell } from './shell-site';

export { arrived, expect, stats } from './shell-site';

/** 可以從網址直接看大招特寫的建置。和一般建置分開，才能同時確認一般建置裡沒有這個入口。 */
export const test = shell.extend<{}, { site: string }>({
  site: [async ({}, use) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-cutin-')), names = ['STARSHORE_GAME', 'VITE_CUTIN_VIEWER'] as const, before = names.map(name => process.env[name]);
    for (const name of names) process.env[name] = '1';
    try { await build({ logLevel: 'error', build: { outDir } }); } finally { names.forEach((name, i) => { if (before[i] === undefined) delete process.env[name]; else process.env[name] = before[i]; }); }
    const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
    try { await use(server.resolvedUrls!.local[0]! + 'game.html?debug&cutin='); } finally { await server.close(); await rm(outDir, { recursive: true, force: true }); }
  }, { scope: 'worker', timeout: 60_000 }],
});
