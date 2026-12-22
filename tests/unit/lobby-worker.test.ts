import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lobbyResponse, RoomDirectory } from '../../worker/rooms';

const hex = () => randomBytes(24).toString('hex');
const url = 'https://lobby.example/api/rooms';

// 用 Node 內建的 SQLite 取代 Durable Object 的儲存，介面與 Worker 實際使用的相同。
function localDirectory() {
  const db = new DatabaseSync(':memory:');
  const directory = new RoomDirectory({
    exec(query: string, ...params: (string | number)[]) {
      const rows = db.prepare(query).all(...params) as Record<string, unknown>[];
      return { toArray: () => rows };
    },
  });
  return { directory, close: () => db.close() };
}

let directory: RoomDirectory;
let close: () => void;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000);
  ({ directory, close } = localDirectory());
});
afterEach(() => {
  close();
  vi.useRealTimers();
});

const room = {
  id: hex(), token: hex(), seq: 1, peer: 'starshore-host-' + hex().slice(0, 16),
  name: '小熊的房', occupied: 1, capacity: 4, locked: false, status: 'waiting',
};
const write = (patch: Record<string, unknown> = {}) =>
  lobbyResponse(new Request(url, { method: 'POST', body: JSON.stringify({ ...room, ...patch }) }), directory);
const list = async (...reconnect: string[]) => {
  const query = reconnect.map(id => 'reconnect=' + id).join('&');
  const response = await lobbyResponse(new Request(url + '?' + query), directory);
  return { status: response.status, body: await response.json() as { rooms: unknown[]; reconnect: unknown[] } };
};

describe('登記與列表', () => {
  it('房主登記後，大廳列出房名、人數、上限、是否有密碼與狀態', async () => {
    expect((await write()).status).toBe(200);
    expect((await list()).body).toEqual({
      rooms: [{ id: room.id, name: '小熊的房', occupied: 1, capacity: 4, locked: false, status: 'waiting' }],
      reconnect: [],
    });
  });

  it('公開列表找不到房主的連線識別碼，也找不到更新權杖', async () => {
    await write();
    const text = JSON.stringify((await list()).body);
    expect(text).not.toContain(room.peer);
    expect(text).not.toContain(room.token);
  });
});

describe('更新規則', () => {
  it('權杖不符的更新被拒絕，房間內容不變', async () => {
    await write();
    expect((await write({ token: hex(), name: '搶房', seq: 2 })).status).toBe(403);
    expect(((await list()).body.rooms[0] as { name: string }).name).toBe('小熊的房');
  });

  it('序號較舊或相同的更新被忽略', async () => {
    await write({ seq: 5, occupied: 2 });
    await write({ seq: 4, occupied: 3 });
    await write({ seq: 5, occupied: 4 });
    expect(((await list()).body.rooms[0] as { occupied: number }).occupied).toBe(2);
  });

  it('關閉後，在途的舊更新不能讓房間重新出現', async () => {
    await write();
    await write({ status: 'closed', seq: 3 });
    await write({ status: 'waiting', seq: 2 });
    await write({ status: 'waiting', seq: 4 });
    expect((await list(room.id)).body).toEqual({ rooms: [], reconnect: [] });
  });
});

describe('各狀態的可見性', () => {
  const only = async (status: string, ...reconnect: string[]) => (await list(...reconnect)).body;

  it.each(['waiting', 'replacement'])('%s 的房間出現在公開列表', async status => {
    await write({ status });
    expect((await only(status)).rooms).toHaveLength(1);
  });

  it.each(['playing', 'hidden', 'closed'])('%s 的房間不出現在公開列表', async status => {
    await write({ status });
    expect((await only(status)).rooms).toEqual([]);
  });

  it('進行中的房間只對帶著該房 ID 的人顯示為等待重連', async () => {
    await write({ status: 'playing' });
    expect((await only('playing')).reconnect).toEqual([]);
    expect((await only('playing', hex())).reconnect).toEqual([]);
    expect((await only('playing', room.id)).reconnect).toEqual([{ id: room.id, name: '小熊的房' }]);
  });

  it('等待中的房間不重複出現在重連清單，房主關閉的也不會', async () => {
    await write({ status: 'waiting' });
    expect((await only('waiting', room.id)).reconnect).toEqual([]);
    await write({ status: 'closed', seq: 2 });
    expect((await only('closed', room.id)).reconnect).toEqual([]);
  });
});

describe('過期', () => {
  it('兩分鐘沒更新的房間從列表消失，持續更新的房間留著', async () => {
    const other = { id: hex(), token: hex() };
    await write();
    await write({ ...other, peer: 'starshore-host-other00000', name: '常駐' });
    vi.advanceTimersByTime(100_000);
    await write({ ...other, seq: 2 });
    vi.advanceTimersByTime(25_000);
    expect((await list()).body.rooms).toHaveLength(1);
    vi.advanceTimersByTime(96_000);
    expect((await list()).body).toEqual({ rooms: [], reconnect: [] });
  });
});

describe('加入時才取得連線識別碼', () => {
  const lookup = (id: string) => lobbyResponse(new Request(`${url}/${id}`), directory);

  it('帶著房間 ID 查詢，才取得房主的連線識別碼', async () => {
    await write();
    const response = await lookup(room.id);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ peer: room.peer });
  });

  it('進行中的房間也能查，供原玩家重連', async () => {
    await write({ status: 'playing' });
    expect((await lookup(room.id)).status).toBe(200);
  });

  it.each(['不存在', '已關閉', '已過期', '格式不符'])('%s的房間查不到', async kind => {
    await write();
    if (kind === '已關閉') await write({ status: 'closed', seq: 2 });
    if (kind === '已過期') vi.advanceTimersByTime(121_000);
    const id = kind === '不存在' ? hex() : kind === '格式不符' ? '../' + room.id : room.id;
    expect((await lookup(id)).status).toBe(404);
  });
});

describe('輸入驗證', () => {
  it.each([
    ['人數超過上限', { occupied: 5, capacity: 4 }],
    ['上限不在 2 到 4 之間', { capacity: 5 }],
    ['等待中卻已滿員', { occupied: 4, capacity: 4, status: 'waiting' }],
    ['人數為零', { occupied: 0 }],
    ['房名空白', { name: '  ' }],
    ['房名過長', { name: '長'.repeat(33) }],
    ['未知狀態', { status: 'lobby' }],
    ['序號不是正整數', { seq: 0 }],
    ['權杖格式不符', { token: 'abc' }],
    ['房間 ID 格式不符', { id: 'abc' }],
    ['連線識別碼格式不符', { peer: '含 空白' }],
    ['密碼旗標不是布林', { locked: 'yes' }],
  ])('%s，回 400 且不登記', async (_label, patch) => {
    expect((await write(patch)).status).toBe(400);
    expect((await list()).body.rooms).toEqual([]);
  });

  it('內容不是 JSON，回 400', async () => {
    const response = await lobbyResponse(new Request(url, { method: 'POST', body: '{' }), directory);
    expect(response.status).toBe(400);
  });

  it('請求過大，回 413', async () => {
    const response = await lobbyResponse(new Request(url, { method: 'POST', body: 'x'.repeat(3000) }), directory);
    expect(response.status).toBe(413);
  });

  it('不認得的路徑回 404，不支援的方法回 405', async () => {
    expect((await lobbyResponse(new Request('https://lobby.example/other'), directory)).status).toBe(404);
    expect((await lobbyResponse(new Request(url, { method: 'DELETE' }), directory)).status).toBe(405);
  });
});

describe('遠端儲存', () => {
  // Durable Object 的代理每個呼叫都回傳 Promise，Worker 不能假設是同步的。
  it('儲存的每個呼叫都是非同步時，登記、列表與查詢照常運作', async () => {
    const remote = {
      list: async (ids: string[]) => directory.list(ids),
      peer: async (id: string) => directory.peer(id),
      write: async (data: Parameters<RoomDirectory['write']>[0]) => directory.write(data),
    };
    const post = (patch = {}) =>
      lobbyResponse(new Request(url, { method: 'POST', body: JSON.stringify({ ...room, ...patch }) }), remote);
    expect((await post()).status).toBe(200);
    expect((await post({ token: hex(), seq: 2 })).status).toBe(403);
    const listed = await (await lobbyResponse(new Request(url), remote)).json() as { rooms: unknown[] };
    expect(listed.rooms).toHaveLength(1);
    const found = await lobbyResponse(new Request(`${url}/${room.id}`), remote);
    expect(await found.json()).toEqual({ peer: room.peer });
  });
});

describe('審查補強', () => {
  it('跨來源的預檢請求回 204 並列出允許的方法與標頭', async () => {
    const response = await lobbyResponse(new Request(url, { method: 'OPTIONS' }), directory);
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST, OPTIONS');
    expect(response.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
  });

  it('房主換了連線識別碼後再登記，查詢拿到新的', async () => {
    await write();
    await write({ seq: 2, peer: 'starshore-host-renewed0000' });
    const found = await lobbyResponse(new Request(`${url}/${room.id}`), directory);
    expect(await found.json()).toEqual({ peer: 'starshore-host-renewed0000' });
  });

  it('開放席位的房間，帶著該房 ID 的人只在等待重連看到，不重複出現在公開列表', async () => {
    await write({ status: 'replacement' });
    expect((await list()).body.rooms).toHaveLength(1);
    const mine = (await list(room.id)).body;
    expect(mine.rooms).toEqual([]);
    expect(mine.reconnect).toEqual([{ id: room.id, name: '小熊的房' }]);
  });

  it('同時存在的房間達上限後，新房間被拒絕，既有房間仍可更新', async () => {
    await write();
    for (let i = 1; i < 200; i++) await write({ id: hex(), token: hex() });
    expect((await write({ id: hex(), token: hex() })).status).toBe(503);
    expect((await write({ seq: 2 })).status).toBe(200);
    const mine = { id: hex(), token: hex() };
    vi.advanceTimersByTime(121_000);
    expect((await write(mine)).status).toBe(200);
  });

  it('公開列表最多回傳 100 間', async () => {
    for (let i = 0; i < 150; i++) await write({ id: hex(), token: hex() });
    expect((await list()).body.rooms).toHaveLength(100);
  });
});

describe('房主轉移', () => {
  const peerOf = async () => (await (await lobbyResponse(new Request(`${url}/${room.id}`), directory)).json() as { peer: string }).peer;

  it('新房主帶著舊權杖換上自己的權杖：房間的連線識別碼改成新的，舊房主之後的更新被拒絕', async () => {
    await write({ status: 'playing' });
    const next = { token: hex(), peer: 'starshore-host-successor00', previous: room.token, seq: 1, status: 'playing' };
    expect((await write(next)).status).toBe(200);
    expect(await peerOf()).toBe('starshore-host-successor00');
    // 舊房主（含還沒被關掉的分頁）再更新或關房都被拒絕。
    expect((await write({ seq: 99, peer: 'starshore-host-oldoldold00' })).status).toBe(403);
    expect((await write({ seq: 100, status: 'closed' })).status).toBe(403);
    expect(await peerOf()).toBe('starshore-host-successor00');
    // 新房主用新權杖正常更新。
    expect((await write({ ...next, previous: undefined, seq: 2, peer: 'starshore-host-successor00' })).status).toBe(200);
  });

  it('沒帶或帶錯舊權杖的人不能接手；先到的接手者讓後來的落空', async () => {
    await write({ status: 'playing' });
    expect((await write({ token: hex(), peer: 'starshore-host-stranger0000' })).status).toBe(403);
    expect((await write({ token: hex(), peer: 'starshore-host-stranger0000', previous: hex() })).status).toBe(403);
    expect((await write({ token: hex(), peer: 'starshore-host-first0000000', previous: room.token })).status).toBe(200);
    expect((await write({ token: hex(), peer: 'starshore-host-second000000', previous: room.token })).status).toBe(403);
    expect(await peerOf()).toBe('starshore-host-first0000000');
  });

  it('已關閉的房間不能用轉移復活；格式不對的舊權杖被擋', async () => {
    await write({ status: 'playing' });
    await write({ seq: 2, status: 'closed' });
    expect((await write({ token: hex(), peer: 'starshore-host-revive000000', previous: room.token, seq: 3, status: 'playing' })).status).toBe(403);
    expect((await write({ previous: 'short' })).status).toBe(400);
  });
});

