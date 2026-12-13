import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { dist, release } from './check-pages.mjs';

// 公開庫的 Git 歷史與開發庫完全分開。工作目錄永遠只指向 dist。
const remote = 'https://github.com/Clover7Pie/StarshoreBrigade.git';
const gitDir = resolve('.publish/pages.git');
const auth = ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'];
if (!existsSync(gitDir)) {
  execFileSync('git', [...auth, 'clone', '--bare', remote, gitDir], { stdio: 'inherit' });
}
function git(...args) {
  return execFileSync('git', [
    '--git-dir=' + gitDir, '--work-tree=' + dist,
    ...auth, '-c', 'core.autocrlf=false',
    '-c', 'user.name=Clover7Pie', '-c', 'user.email=328019486+Clover7Pie@users.noreply.github.com',
    ...args,
  ], { cwd: dist, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
}
assert.equal(git('remote', 'get-url', 'origin'), remote);
git('add', '--all', '--', '.');
assert.deepEqual(git('ls-files').split('\n').sort(), release);
if (git('diff', '--cached', '--name-only')) {
  console.log(git('commit', '-m', '發布星岸破魔團出招試玩版'));
}
git('push', remote, 'HEAD:refs/heads/main');
