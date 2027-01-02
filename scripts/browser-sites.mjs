// 和 Chromium 安裝並行。四種站的設定會暫時改動環境變數，所以各自依序建置。
import { appendFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite } from '../tests/browser/site-build.ts';

const root = await mkdtemp(join(tmpdir(), 'starshore-sites-'));
for (const kind of ['shell', 'puppet', 'story', 'offline']) {
  console.time(kind);
  await buildSite(kind, join(root, kind));
  console.timeEnd(kind);
}
// 全部完成才交給後續步驟，避免測試讀到建置途中的檔案。
const setting = 'STARSHORE_BROWSER_SITES=' + root;
if (process.env.GITHUB_ENV) await appendFile(process.env.GITHUB_ENV, setting + '\n');
else console.log(setting);
