import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, settled, stats, test } from './shell-site';

test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26';
type Saved = { story: string[]; hints: string[]; pending: string[]; crab: { wins: number; ore: number } };
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as Saved, key);
const beaten = (wins: number) => ({ seen: true, wins, ore: 4, core: 1, best: 9, fastest: 5 });
const all = Object.fromEntries(['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon', 'eclipse'].map(id => [id, beaten(3)]));

/** 帶著一份存檔，從港口走進圖鑑館。 */
async function enter(page: Page, site: string, save: object = {}) {
  await page.addInitScript(([key, text]) => { if (location.protocol !== 'about:' && !localStorage.getItem(key!)) localStorage.setItem(key!, text!); },
    [key, whole({ team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'], ...save })]);
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click();
  await arrived(page, 'codex');
}
/** 一直按到劇情演完、回到圖鑑館。前情卡剛出現時不收點擊，所以要重試。 */
const finish = (page: Page) => expect(async () => {
  if (await page.locator('html[data-screen=story]').count()) await page.keyboard.press('Enter');
  expect(await page.locator('html').getAttribute('data-screen')).toBe('codex');
}).toPass({ timeout: 40_000, intervals: [500] });
const shelf = (page: Page) => page.getByRole('navigation', { name: '選擇巨獸' }).getByRole('button');
const music = (page: Page) => page.evaluate(() => (window as unknown as { audio: { status(): { wanted: string | null } } }).audio.status().wanted);
const forms = (page: Page) => page.getByRole('group', { name: '四階段' }).getByRole('button');

test('全新存檔只看得到剪影，回港口走得回去', async ({ page, site }) => {
  await enter(page, site);
  await expect(shelf(page)).toHaveCount(10);
  await expect(page.getByRole('heading', { name: '？？？' })).toBeVisible();
  await expect(forms(page)).toHaveCount(0);
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expectTidy(page);
  await page.getByRole('button', { name: '劇情回顧' }).click();
  // 這份存檔看過序章和戰前對話，巨蟹戰後、玄龜、巨鹿、炎蜥、九尾狐、帝蠍、天鵬、蛛后、白龍和魔狼的戰前戰後，雪乃、夜月加入，第二、三章開場和結局還鎖著。結局有兩幕，只算一段。
  await expect(page.locator('button[data-tale]')).toHaveCount(2);
  await expect(page.locator('.codex-card.locked')).toHaveCount(24);
  // 序章在港口演，場景和圖鑑館不同，回來仍停在劇情回顧的同一張卡
  expect(await music(page)).toBe('music-port');
  await page.getByRole('button', { name: '播放序章' }).press('Enter');
  await arrived(page, 'story');
  await expect.poll(() => music(page)).toBe('music-story-calm');
  await page.keyboard.press('Escape');
  await finish(page);
  await expect(page.getByRole('button', { name: '播放序章', exact: true })).toBeFocused();
  await expect.poll(() => music(page)).toBe('music-port');
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
});

test('打贏一次：四階段、招式、故事、平靜；看劇情回到原位，進度不變', async ({ page, site }) => {
  await enter(page, site, { crab: beaten(1), pending: ['after:crab'] });
  await shelf(page).first().click();
  await expect(page.locator('.codex-window.live')).toBeVisible();
  await expect(forms(page)).toHaveCount(5);
  await forms(page).nth(3).click();
  await expect(forms(page).nth(3)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: '招式' }).click();
  await page.getByRole('button', { name: /深海漩渦/ }).click();
  await expect(forms(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  await forms(page).last().click();
  await expect(page.getByRole('heading', { name: '平靜之後' })).toBeVisible();
  await expectTidy(page);
  await shelf(page).nth(1).click();
  await expect(page.getByRole('heading', { name: '？？？' })).toBeVisible();

  const before = await saved(page);
  await page.getByRole('button', { name: '劇情回顧' }).click();
  await expect(page.getByRole('button', { name: '播放巨蟹戰後，還沒看' })).toBeVisible();
  // 略過：沒看過的段落會記下來
  await page.getByRole('button', { name: '播放巨蟹戰後，還沒看' }).click();
  await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  await finish(page);
  const card = page.getByRole('button', { name: '播放巨蟹戰後，略過了' });
  await expect(card).toBeVisible();
  const after = await saved(page);
  expect(after.story).toEqual([...before.story, 'after:crab']);
  expect(after.pending).toEqual([]);
  expect(after.crab).toEqual(before.crab);
  expect(after.hints).toContain('port:story:after:crab');
  // 看完：記號拿掉
  await card.click();
  await arrived(page, 'story');
  await finish(page);
  await expect(page.getByRole('button', { name: '播放巨蟹戰後', exact: true })).toBeVisible();
  await page.goBack();
  await arrived(page, 'port');
  // 重新進來不停在上次那一頁，直接翻到最新遇到的那隻
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click();
  await arrived(page, 'codex');
  await expect(page.getByRole('button', { name: '巨獸', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: '潮甲巨蟹' })).toBeVisible();
});

test('全部打完：通知新被動，返回手勢先收通知，之後不再跳', async ({ page, site }) => {
  await enter(page, site, all);
  const notice = page.getByRole('dialog', { name: '學會新被動' });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole('listitem')).toHaveCount(10);
  await expect(notice).toContainText('公會的編成');
  await expectTidy(page);
  await page.goBack();
  await expect(notice).toBeHidden();
  await arrived(page, 'codex');
  expect((await saved(page)).hints.filter(id => id.startsWith('codex:passive:'))).toHaveLength(10);
  for (let i = 0; i < 10; i++) {
    await shelf(page).nth(i).click();
    await expect(page.locator('.codex-stamp')).toHaveText('已討伐');
    await expect(page.locator('.codex-picture svg, .codex-window.live')).toHaveCount(1);
  }
  await page.goBack();
  await arrived(page, 'port');
});

for (const [width, height] of [[667, 375], [1280, 720]] as const) test(`圖鑑館在 ${width}×${height} 不擠`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { crab: beaten(1) });
  await shelf(page).first().click();
  await expectTidy(page);
  await page.getByRole('tab', { name: '招式' }).click();
  await expectTidy(page);
  await page.getByRole('button', { name: '劇情回顧' }).click();
  await expectTidy(page);
});

interface Codex {
  codex: { boss: { where(mark: string): unknown; skeleton: { rig: { middle: number; ground: number } }; scale: number; size: number; stand: { x: number; z: number }; spots: { array: Float32Array }; cover: { array: Float32Array }; skins: { art: { kind?: string }; count: number }[]; player: { action: string; posture(): { value(name: string): number } } } | null };
  starshore: { stage: { screen(x: number, y: number, z: number): [number, number] } };
}
const shelved = Object.keys(all);
/** 翻到第幾隻，等牠和牠的戰場都換好。 */
async function turnTo(page: Page, i: number) { await shelf(page).nth(i).click(); await expect(page.locator(`.codex-window.live[data-shown=${shelved[i]}]`)).toBeVisible({ timeout: 20_000 }); }
const learned = Object.keys(all).map(id => 'codex:passive:' + id);
/** 現在這隻的動作、平靜了幾成，還有看得到的零件在畫面上佔的範圍（不含水和光）。 */
const beast = (page: Page) => page.evaluate(() => {
  const { codex: { boss }, starshore: { stage } } = window as unknown as Codex; if (!boss) return null;
  const { middle, ground } = boss.skeleton.rig, scale = boss.scale * boss.size, { x, z } = boss.stand, posture = boss.player.posture(), lift = posture.value('lift'), box = { left: 1e9, right: 0, top: 1e9 };
  let at = 0;
  for (const { art, count } of boss.skins) {
    if (!art.kind) for (let i = at; i < at + count; i++) if (boss.cover.array[i]! > .05) { const [u, v] = stage.screen(x + (boss.spots.array[i * 3]! - middle) * scale, (ground - boss.spots.array[i * 3 + 1]! + lift) * scale, z); box.left = Math.min(box.left, u * innerWidth); box.right = Math.max(box.right, u * innerWidth); box.top = Math.min(box.top, v * innerHeight); }
    at += count;
  }
  const pane = document.querySelector('.codex-window')!.getBoundingClientRect();
  return { action: boss.player.action, calm: posture.value('calm'), size: boss.size, foot: stage.screen(x, 0, z)[1] * innerHeight, box, pane: { left: pane.left, right: pane.right, top: pane.top } };
});

for (const reduced of [true, false]) test(`平靜：直接點、從每一階點、連點，都真的趴下${reduced ? '（減少動態）' : ''}`, async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await enter(page, site, { ...all, hints: learned });
  for (let i = 9; i >= 0; i--) {
    await turnTo(page, i);
    for (const from of i === 9 ? [null, 0, 1, 2, 3] : [3]) {
      if (from !== null) await forms(page).nth(from).click();
      await forms(page).last().click();
      await expect.poll(async () => { const { action, calm } = (await beast(page))!; return [action, calm]; }, { timeout: 5000, message: `第 ${i + 1} 隻，從 ${from}` }).toEqual(['calm', 1]);
    }
  }
  // 連點：最後點的那個才算
  await shelf(page).nth(9).click();
  await page.evaluate(() => { const go = (form: string) => document.querySelector<HTMLElement>(`.codex-forms [data-form="${form}"]`)!.click(); for (const form of ['3', 'calm', '1', '3', 'calm', '2', 'calm']) go(form); });
  await expect.poll(async () => { const { action, calm } = (await beast(page))!; return [action, calm]; }).toEqual(['calm', 1]);
  // 招式示範還在等的時候改看平靜，不會又站起來
  await page.getByRole('tab', { name: '招式' }).click();
  await page.evaluate(() => { document.querySelector<HTMLElement>('[data-move="1"]')!.click(); document.querySelector<HTMLElement>('.codex-forms .calm')!.click(); });
  await page.waitForTimeout(700);
  expect(await beast(page)).toMatchObject({ action: 'calm' });
  await expect.poll(() => beast(page)).toMatchObject({ action: 'calm', calm: 1 });
});

test('招式：十隻的四招都會演出來，每招不一樣', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await enter(page, site, { ...all, hints: learned });
  for (let i = 0; i < 10; i++) {
    await turnTo(page, i);
    await page.getByRole('tab', { name: '招式' }).click();
    const acts: string[] = [];
    for (const move of [0, 1, 2, 3]) {
      await page.locator(`[data-move="${move}"]`).click();
      await expect.poll(async () => { const { action } = (await beast(page))!; return action !== 'idle' && !acts.includes(action); }, { message: `第 ${i + 1} 隻第 ${move + 1} 招` }).toBe(true);
      acts.push((await beast(page))!.action);
    }
  }
});

for (const [width, height] of [[667, 375], [844, 390], [1280, 720]] as const) test(`${width}×${height}：十隻的每一階都完整在大圖框裡，第一階不會太小`, async ({ page, site, isMobile }) => {
  test.skip(isMobile, '自己設視窗大小');
  await page.setViewportSize({ width, height }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { ...all, hints: learned });
  for (let i = 0; i < 10; i++) {
    await turnTo(page, i);
    const tops: number[] = [];
    for (const form of [0, 1, 2, 3]) {
      await forms(page).nth(form).click(); await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const { box, pane, foot } = (await beast(page))!, told = `第 ${i + 1} 隻第 ${form + 1} 階 ${JSON.stringify(box)} ${JSON.stringify(pane)}`;
      expect(box.left, told).toBeGreaterThan(pane.left + 2); expect(box.right, told).toBeLessThan(pane.right - 2); expect(box.top, told).toBeGreaterThan(pane.top + 2); tops.push(foot - box.top);
      if (process.env.CODEX_SHOTS && (form === 0 || form === 3)) await page.screenshot({ path: `${process.env.CODEX_SHOTS}/${width}-${i}-${form + 1}.png`, clip: await page.locator('.codex-window').boundingBox() ?? undefined });
    }
    // 第一階至少是第四階的七成五高（左右已經頂滿的除外）；魔狼每一階都比前一階高
    const wide = await beast(page).then(now => now!.box.right - now!.box.left > (now!.pane.right - now!.pane.left) * .88);
    if (!wide) expect(tops[0]! / tops[3]!, `第 ${i + 1} 隻 ${tops}`).toBeGreaterThan(.72);
    if (i === 9) for (const form of [1, 2, 3]) expect(tops[form]!).toBeGreaterThan(tops[form - 1]!);
  }
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) test(`換階時大小${reducedMotion === 'reduce' ? '直接到位（減少動態）' : '慢慢變，不會跳一下'}`, async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion });
  await enter(page, site, { ...all, hints: learned });
  await turnTo(page, 9);
  /** 點下去、換好外觀的那一刻多大，最後停在多大。 */
  const change = async (form: string) => {
    const [before, now] = await page.evaluate(async form => {
      const { codex } = window as unknown as Codex, was = codex.boss!.size;
      document.querySelector<HTMLElement>(`.codex-forms [data-form="${form}"]`)!.click(); for (let i = 0; i < 20; i++) await Promise.resolve();
      return [was, codex.boss!.size] as const;
    }, form);
    await page.waitForTimeout(5000);
    return [before, now, (await beast(page))!.size] as const;
  };
  for (const form of ['3', '0', '2', 'calm']) {
    const [before, now, after] = await change(form), told = `${form}：${before} ${now} ${after}`;
    expect(Math.abs(after / before - 1), told).toBeGreaterThan(.02);
    expect(Math.abs(now / (reducedMotion === 'reduce' ? after : before) - 1), told).toBeLessThan(.001);
  }
});

/** 每畫一格記一筆：在哪個場景、場上有沒有首領。 */
interface Watched { drawn: [string | null, number][]; starshore: { stage: { current: string | null; set: { body: { scene: object } } | null; standees: Set<{ root: { visible: boolean } }>; renderer: { render(scene: object, camera: object): void; getRenderTarget(): unknown } } } }
const watchFrames = (page: Page) => page.evaluate(() => {
  const w = window as unknown as Watched, { stage } = w.starshore, { renderer } = stage, render = renderer.render.bind(renderer);
  w.drawn = [];
  renderer.render = (scene, camera) => {
    render(scene, camera);
    if (renderer.getRenderTarget() || scene !== stage.set?.body.scene) return;
    const now: [string | null, number] = [stage.current, [...stage.standees].filter(({ root }) => root.visible).length], last = w.drawn.at(-1);
    if (last?.join() !== now.join()) w.drawn.push(now);
  };
});
const field = (page: Page) => page.evaluate(() => (window as unknown as Watched).starshore.stage.current);

test('每隻首領站在自己的戰場：換的時候沒有一格是空場景，來回換不會越積越多', async ({ page, site, isMobile }) => {
  await enter(page, site, { ...all, hints: learned });
  expect(await field(page)).toBe('eclipse');
  await watchFrames(page);
  const order = isMobile ? [0, 5, 8] : shelved.map((_, i) => i);
  for (const i of order) { await turnTo(page, i); expect(await field(page)).toBe(i ? shelved[i] : 'reef'); }
  const settled = async () => { await page.waitForTimeout(600); const { textures, geometries } = await stats(page); return { textures, geometries }; };
  await turnTo(page, 5); const first = await settled();
  await turnTo(page, 8); await turnTo(page, 0); await turnTo(page, 5); expect(await settled()).toEqual(first);
  // 每一格都剛好一隻首領，場景也只在換的那一刻變
  const drawn = await page.evaluate(() => (window as unknown as Watched).drawn);
  expect(drawn.filter(([, count]) => count !== 1)).toEqual([]);
  // 連翻好幾隻：只停在最後一隻，中間的不載
  await page.evaluate(() => { (window as unknown as Watched).drawn = []; for (const id of ['stone', 'forest', 'lava', 'frost']) document.querySelector<HTMLElement>(`.codex-shelf [data-boss=${id}]`)!.click(); });
  await expect(page.locator('.codex-window.live[data-shown=frost]')).toBeVisible({ timeout: 20_000 });
  expect(await field(page)).toBe('frost');
  // swap 恢復舞台時先登記下一格，data-shown 隨即更新；等這一格真的畫完再核對完整紀錄。
  await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => done())));
  expect(new Set(await page.evaluate(() => (window as unknown as Watched).drawn.map(([set]) => set)))).toEqual(new Set(['sand', 'frost']));
  // 載到一半就離開，港口照常
  await shelf(page).nth(6).click();
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
  expect(await field(page)).toBe('harbor');
});

test('還沒遇過的首領不透露牠的戰場；戰場沒載到就留在原來的場景', async ({ page, site }) => {
  await enter(page, site, { crab: beaten(1), stone: { seen: true, wins: 0 }, forest: { seen: true, wins: 0 } });
  expect(await field(page)).toBe('forest');
  await shelf(page).nth(8).click();
  await expect(page.getByRole('heading', { name: '？？？' })).toBeVisible();
  await expect(page.locator('.codex-window[data-shown=dragon]:not(.live)')).toBeVisible();
  expect(await field(page)).toBe('forest');
  // 巨蟹看過一次，動作已經載好；之後圖片都拿不到，只有戰場載不到
  await turnTo(page, 0); await turnTo(page, 1); expect(await field(page)).toBe('stone');
  await page.route(/\.webp/, route => route.abort());
  await turnTo(page, 0);
  expect(await field(page)).toBe('stone');
  expect(await page.evaluate(() => { const { codex } = window as unknown as Codex; return codex.boss!.stand !== null; })).toBe(true);
});
