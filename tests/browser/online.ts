import { DatabaseSync } from 'node:sqlite';
import { type BrowserContext, expect as plainExpect, type Page, test as base } from '@playwright/test';
import { drawing, patient, patientExpect, patientPage, patientTest, saveDrawing } from './drawing';
import { createServer } from 'vite';
import { WebSocketServer, type WebSocket } from 'ws';
import { lobbyResponse, RoomDirectory } from '../../worker/rooms';

// 雙瀏覽器測試的本機環境：假的 PeerJS 配對服務只轉送 WebRTC 協商，
// 大廳用正式 Worker 的路由與 Node 內建的 SQLite，完全不連外部網路。
async function signalServer() {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await new Promise(done => server.once('listening', done));
  const peers = new Map<string, WebSocket>();
  server.on('connection', (socket, request) => {
    const id = new URL(request.url ?? '', 'http://localhost').searchParams.get('id') ?? '';
    peers.set(id, socket);
    socket.on('message', data => {
      const message = JSON.parse(String(data));
      if (!message.dst) return;
      const target = peers.get(message.dst);
      if (target) target.send(JSON.stringify({ ...message, src: id }));
      // 與正式配對服務一樣，對象不在線上就回報逾期。
      else if (message.type === 'OFFER') socket.send(JSON.stringify({ type: 'EXPIRE', src: message.dst }));
    });
    socket.on('close', () => { if (peers.get(id) === socket) peers.delete(id); });
    socket.send(JSON.stringify({ type: 'OPEN' }));
  });
  const address = server.address();
  if (typeof address !== 'object' || !address) throw Error('無法取得配對服務埠號');
  return { port: address.port, close: () => new Promise(done => server.close(done)) };
}

function localDirectory() {
  const db = new DatabaseSync(':memory:');
  return new RoomDirectory({
    exec(query: string, ...params: (string | number)[]) {
      const rows = db.prepare(query).all(...params) as Record<string, unknown>[];
      return { toArray: () => rows };
    },
  });
}

async function startSite() {
  const signal = await signalServer();
  // 每個測試換一份新的大廳，前一個測試留下的房間不會影響下一個。
  const lobby = { directory: localDirectory() };
  process.env.VITE_SIGNAL_PORT = String(signal.port);
  process.env.VITE_LOBBY_URL = '/api/rooms';
  const vite = await createServer({
    server: { host: '127.0.0.1', port: 0, hmr: false },
    clearScreen: false,
    logLevel: 'error',
    plugins: [{
      name: 'test-lobby',
      configureServer(server) {
        server.middlewares.use(async (incoming, outgoing, next) => {
          if (!incoming.url?.startsWith('/api/rooms')) return next();
          const chunks: Buffer[] = [];
          for await (const chunk of incoming) chunks.push(chunk as Buffer);
          const body = chunks.length ? Buffer.concat(chunks) : undefined;
          const response = await lobbyResponse(new Request('http://localhost' + incoming.url, {
            method: incoming.method, body: incoming.method === 'GET' ? undefined : body,
          }), lobby.directory);
          outgoing.writeHead(response.status, Object.fromEntries(response.headers));
          outgoing.end(await response.text());
        });
      },
    }],
  });
  await vite.listen();
  const url = vite.resolvedUrls?.local[0];
  if (!url) throw Error('無法取得測試站網址');
  return { url, signal: signal.port, reset: () => { lobby.directory = localDirectory(); }, close: async () => { await vite.close(); await signal.close(); } };
}

export const test = patientTest(base.extend<{ player: () => Promise<Page> }, { site: { url: string; signal: number; reset(): void } }>({
  // 戰鬥畫面是 3D 的，怎麼畫見 drawing.ts。
  launchOptions: [async ({ launchOptions }, use) => use(drawing(launchOptions)), { scope: 'worker' }],
  site: [async ({}, use) => {
    const site = await startSite();
    try { await use(site); } finally { await site.close(); }
  }, { scope: 'worker' }],
  // 每位玩家各自一個獨立的瀏覽器環境，不共用本機儲存。
  player: async ({ browser, site }, use) => {
    site.reset();
    const contexts: BrowserContext[] = [];
    const { viewport, isMobile, hasTouch } = test.info().project.use;
    // 每位玩家都開一個完整的遊戲頁面，預設的 30 秒在電腦忙或沒有顯示卡時不夠；測試自己訂的時限照用。
    test.info().setTimeout(Math.max(test.info().timeout, patient(90_000)));
    await use(async () => {
      const context = await browser.newContext({ viewport, isMobile, hasTouch, baseURL: site.url,
        permissions: ['clipboard-read', 'clipboard-write'] });
      contexts.push(context);
      // 一條測試同時開好幾個遊戲頁，畫得更省。
      await saveDrawing(context, 1500);
      const page = patientPage(await context.newPage());
      page.setDefaultTimeout(patient(8000, 6));
      return page;
    });
    for (const context of contexts) await context.close();
  },
}));
export const expect = patientExpect(plainExpect);
