// 使用與測試相同的 Chromium 和啟動參數，確認這台機器實際用的 WebGL2 驅動。
import { chromium } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { drawing } from '../tests/browser/drawing.ts';

async function renderer() {
  const browser = await chromium.launch(drawing({}));
  try {
    const page = await browser.newPage();
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) throw Error('沒有 WebGL2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
  } finally { await browser.close(); }
}
try {
  console.log('WebGL2 驅動', await renderer());
} catch (error) {
  if (process.env.STARSHORE_GL !== 'mesa') throw error;
  console.warn('無法使用 Mesa，沿用 SwiftShader', error.message);
  delete process.env.STARSHORE_GL;
  console.log('WebGL2 驅動', await renderer());
}
const result = spawnSync(process.execPath, ['node_modules/playwright/cli.js', 'test', ...process.argv.slice(2)], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
