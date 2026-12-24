// 內部測速頁：game.html?debug&perf。依序走過四個場景量畫格時間，給真機回報用。玩家看不到入口。
import { html } from '../ui/dom';
import type { App } from './app';
import { frameText, frameTimes, type Machine, type Measured, report } from './perf-math';
import './perf.css';

const route = [['title', '標題'], ['port', '港口'], ['forge', '工坊'], ['battle', '戰鬥']] as const;
const levels = { high: '高', mid: '中', low: '低' } as const;
const wishes = { auto: '自動', high: '高', mid: '中', low: '低' } as const;

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
async function arrive(id: string) {
  for (const limit = performance.now() + 60_000; document.documentElement.dataset.screen !== id;) {
    if (performance.now() > limit) throw Error('走不到畫面：' + id);
    await wait(100);
  }
}

/** 這段時間裡每一格隔多久。切到背景的那幾格不算。 */
function sample(ms: number): Promise<number[]> {
  return new Promise(done => {
    const gaps: number[] = [];
    let last = 0, start = 0;
    const frame = (now: number) => {
      if (document.hidden) last = 0;
      else if (last) gaps.push(now - last);
      if (!document.hidden) last = now;
      start ||= now;
      if (now - start < ms || !gaps.length) requestAnimationFrame(frame); else done(gaps);
    };
    requestAnimationFrame(frame);
  });
}

function gpu(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2'), info = context?.getExtension('WEBGL_debug_renderer_info');
  return String(context?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER) ?? '讀不到');
}

export async function runPerf(app: App) {
  // 每個場景量幾秒，網址可以加 &seconds=10 量久一點。
  const seconds = Math.min(60, Math.max(.5, Number(new URLSearchParams(location.search).get('seconds')) || 6));
  const el = html(`<div class="perf"><p class="note perf-now" role="status"></p></div>`);
  document.querySelector('#game')!.append(el);
  const now = el.querySelector<HTMLElement>('.perf-now')!, scenes: Measured[] = [];
  const machine = (): Machine => ({
    gpu: gpu(app.stage.canvas),
    screen: `${innerWidth}×${innerHeight}，像素比 ${devicePixelRatio}`,
    quality: wishes[app.stage.quality],
    browser: navigator.userAgent,
  });
  try {
    for (const [id, name] of route) {
      now.textContent = `測速中：${name}（${scenes.length + 1}／${route.length}）請不要碰畫面`;
      // 戰鬥和工坊都從港口往上疊，先退回港口再走下一站。
      if (id === 'battle') { app.nav.backTo('port'); await arrive('port'); }
      if (id !== 'title') app.nav.open(id);
      await arrive(id);
      // 剛進場的前一段在載圖和淡入，不算。
      await wait(1500);
      const gaps = await sample(seconds * 1000);
      scenes.push({ scene: name, ...frameTimes(gaps), level: levels[app.stage.level], pixels: `${app.stage.canvas.width}×${app.stage.canvas.height}` });
    }
  } catch (error) {
    console.error(error);
    now.textContent = '測速中斷，下面是量到的部分。';
  }
  const text = report(machine(), scenes);
  const panel = html(`<div class="perf-sheet" role="dialog" aria-label="測速結果">
    <h2>測速結果</h2>
    <p class="perf-machine"></p>
    <div class="perf-scroll"><table><thead><tr><th>場景</th><th>平均</th><th>最慢 5%</th><th>畫質</th><th>解析度</th></tr></thead><tbody></tbody></table></div>
    <div class="perf-foot">
      <span class="perf-copied" role="status"></span>
      <button class="plate" data-do="again"><span class="plate-row">重新測</span></button>
      <button class="plate" data-do="close"><span class="plate-row">關閉</span></button>
      <button class="go" data-do="copy"><span class="ol">複製結果</span></button>
    </div>
    <textarea class="perf-text" aria-label="結果文字" readonly rows="3" hidden></textarea>
  </div>`);
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => panel.querySelector<T>(selector)!;
  const { gpu: card, screen, quality } = machine();
  find('.perf-machine').textContent = `${card}　｜　${screen}　｜　畫質設定：${quality}`;
  for (const one of scenes) {
    const row = find<HTMLTableSectionElement>('tbody').appendChild(document.createElement('tr'));
    for (const value of [one.scene, frameText(one.average), frameText(one.slowest), one.level, one.pixels]) row.insertCell().textContent = value;
  }
  const area = find<HTMLTextAreaElement>('.perf-text');
  area.value = text;
  find('[data-do=copy]').onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      find('.perf-copied').textContent = '已複製';
    } catch {
      // 不給用剪貼簿時，把文字攤開讓人自己選。
      area.hidden = false;
      area.select();
      find('.perf-copied').textContent = '請長按下面的文字複製';
    }
  };
  find('[data-do=again]').onclick = () => location.reload();
  find('[data-do=close]').onclick = () => el.remove();
  el.replaceChildren(panel);
}
