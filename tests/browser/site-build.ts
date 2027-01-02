import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

type Variant = 'shell' | 'puppet' | 'story' | 'offline';
type Use = (value: string) => Promise<void>;

// 本機和雲端走同一份建置設定。檢視頁的開關只在該次建置期間打開。
export async function buildSite(kind: Variant, outDir: string) {
  const flag = kind === 'puppet' ? 'VITE_PUPPET_VIEWER' : kind === 'story' ? 'VITE_STORY_VIEWER' : undefined;
  const before = flag && process.env[flag];
  const define = kind === 'shell' || kind === 'puppet' ? { 'import.meta.env.STARSHORE_TEST_REHEARSAL': 'true' } : undefined;
  if (flag) process.env[flag] = '1';
  try {
    await build({ logLevel: 'error', build: { outDir }, define });
  } finally {
    if (flag) {
      if (before === undefined) delete process.env[flag];
      else process.env[flag] = before;
    }
  }
}

// CI 的同一台機器共用當次預建的靜態檔，只讀不改。本機照舊每個程序自行建置和清理。
export async function withSite(kind: Variant, use: Use) {
  const root = process.env.STARSHORE_BROWSER_SITES;
  if (root) return use(join(root, kind));
  const dir = await mkdtemp(join(tmpdir(), 'starshore-' + kind + '-'));
  try {
    await buildSite(kind, dir);
    await use(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const query = { shell: '?debug', puppet: '?debug&puppet=chidori', story: '?debug&story=' };
export function serveSite(kind: keyof typeof query, use: Use) {
  return withSite(kind, async outDir => {
    const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
    try { await use(server.resolvedUrls!.local[0]! + query[kind]); } finally { await server.close(); }
  });
}
