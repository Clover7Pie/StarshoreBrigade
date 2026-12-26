import { preview } from 'vite';
import { arrived, expect, test as shell } from './shell-site';

// 直接提供已建置的 dist/（要先跑 npm run build:site）：確認實際要發布的那一份，舊網址都還到得了。
const test = shell.extend({
  // 帶大廳網址建置的 dist 會連大廳；測試不能連到正式的那一個。
  page: async ({ page }, use) => {
    await page.route(/workers\.dev/, route => route.abort());
    await use(page);
  },
  baseURL: async ({}, use) => {
    const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 0 } });
    try { await use(server.resolvedUrls!.local[0]!); } finally { await server.close(); }
  },
});
test.use({ serviceWorkers: 'block' });

/** 舊網址，以及打開後應該停在哪個畫面。 */
const old = [['hunt.html', 'title'], ['classic.html', 'title'], ['demo.html', 'title'], ['room.html', 'room']] as const;

for (const [file, screen] of old) {
  test(`舊網址 ${file} 帶到${screen === 'room' ? '連線房間' : '首頁'}，保留 ? 和 # 後面的內容`, async ({ page, baseURL }) => {
    await page.goto(file + '?debug&from=old#seat');
    await arrived(page, screen);
    expect(page.url()).toBe(baseURL + '?debug&from=old#seat');
  });
}

test('直接開首頁停在標題；在連線房間重新整理留在房間，離開後就不再帶進去', async ({ page }) => {
  await page.goto('./');
  await arrived(page, 'title');
  await page.goto('room.html');
  await arrived(page, 'room');
  await page.reload();
  await arrived(page, 'room');
  await page.goBack();
  await arrived(page, 'title');
  await page.reload();
  await arrived(page, 'title');
});

test('舊版內嵌的 hunt.html 換掉的是最外層頁面', async ({ page, baseURL }) => {
  // 找一個同網站、不會自己跑程式的頁面當外層。
  await page.goto('licenses.txt');
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('iframe'), { src: './hunt.html' })));
  await page.waitForURL(baseURL!);
  await arrived(page, 'title');
});
