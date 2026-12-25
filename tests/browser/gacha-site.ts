import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { test as shell } from './shell-site';

export { arrived, expect } from './shell-site';

/** 打開抽卡的建置（VITE_GACHA=1）。和公開版分開建，才能同時確認公開版裡什麼都沒有。 */
export async function buildGame(flags: Record<string, string> = {}) {
  const outDir = await mkdtemp(join(tmpdir(), 'starshore-gacha-')), wanted = { STARSHORE_GAME: '1', ...flags };
  const names = ['STARSHORE_GAME', 'VITE_GACHA', 'VITE_STORY_VIEWER'], before = names.map(name => process.env[name]);
  const put = (name: string, value: string | undefined) => { if (value === undefined) delete process.env[name]; else process.env[name] = value; };
  for (const name of names) put(name, (wanted as Record<string, string>)[name]);
  try { await build({ logLevel: 'error', build: { outDir } }); } finally { names.forEach((name, i) => put(name, before[i])); }
  const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
  return {
    url: server.resolvedUrls!.local[0]! + 'game.html',
    /** 建置出來的所有文字檔。 */
    async text() {
      const files = [...await readdir(outDir), ...(await readdir(join(outDir, 'assets'))).map(name => 'assets/' + name)].filter(name => /\.(?:js|css|html|webmanifest)$/.test(name));
      return Promise.all(files.map(async name => ({ name, body: await readFile(join(outDir, name), 'utf8') })));
    },
    async close() { await server.close(); await rm(outDir, { recursive: true, force: true }); },
  };
}

export const test = shell.extend<{}, { site: string }>({
  site: [async ({}, use) => {
    const game = await buildGame({ VITE_GACHA: '1' });
    try { await use(game.url); } finally { await game.close(); }
  }, { scope: 'worker', timeout: 60_000 }],
});
