// 大廳的房間清單：房主登記、玩家列表。不依賴 Cloudflare，儲存由呼叫端注入，方便在本機測試。

export type Sql = {
  exec(query: string, ...params: (string | number)[]): { toArray(): Record<string, unknown>[] };
};

const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
const preflight = {
  ...headers, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (data: unknown, status = 200) => Response.json(data, { status, headers });
const expiry = 120_000;
// 公開大廳沒有登入，用總量擋住灌假房間。
const maxRooms = 200;
const maxListed = 100;

type Listing = {
  id: string; token: string; seq: number; peer: string; name: string;
  occupied: number; capacity: number; locked: boolean; status: string;
  // 房主轉移：新房主帶著舊房主的更新權杖換上自己的新權杖，之後舊房主的更新一律被拒絕。
  previous?: string;
};

export class RoomDirectory {
  constructor(private sql: Sql) {
    sql.exec(`CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY, token TEXT NOT NULL, seq INTEGER NOT NULL, peer TEXT NOT NULL,
      name TEXT NOT NULL, occupied INTEGER NOT NULL, capacity INTEGER NOT NULL,
      locked INTEGER NOT NULL, status TEXT NOT NULL, expires INTEGER NOT NULL
    )`);
  }

  // 公開列表只給等待中與開放席位的房間。進行中的房間只對帶著該房 ID 的人顯示。
  list(ids: string[]) {
    const now = Date.now();
    const rooms = this.sql.exec(`SELECT id,name,occupied,capacity,locked,status FROM rooms
      WHERE expires > ? AND status IN ('waiting','replacement') ORDER BY id LIMIT ${maxListed}`, now).toArray();
    const reconnect = ids.length ? this.sql.exec(`SELECT id,name FROM rooms
      WHERE expires > ? AND status IN ('playing','replacement') AND id IN (${ids.map(() => '?').join(',')})
      ORDER BY id`, now, ...ids).toArray() : [];
    // 原玩家的開放席位房間只以等待重連出現，不在公開列表重複。
    const mine = new Set(reconnect.map(room => room.id));
    return {
      rooms: rooms.filter(room => !mine.has(room.id)).map(room => ({ ...room, locked: room.locked === 1 })),
      reconnect,
    };
  }

  // 房主的連線識別碼只在有人帶著房間 ID 來加入時才給。
  peer(id: string) {
    const row = this.sql.exec(`SELECT peer FROM rooms WHERE id = ? AND expires > ? AND status != 'closed'`,
      id, Date.now()).toArray()[0];
    return row ? String(row.peer) : null;
  }

  write(room: Listing): boolean | 'full' {
    const now = Date.now();
    this.sql.exec('DELETE FROM rooms WHERE expires <= ?', now);
    const current = this.sql.exec('SELECT token,seq,status FROM rooms WHERE id = ?', room.id).toArray()[0];
    // 轉移只在帶著目前權杖時成立，而且一次有效：換過之後，舊權杖與先到的另一位接手者都會被拒絕。
    const takeover = !!current && current.token !== room.token && room.previous === current.token && current.status !== 'closed';
    if (current && current.token !== room.token && !takeover) return false;
    // 關閉記錄保留到逾期，在途的舊更新不能讓房間重新出現。
    if (!current && Number(this.sql.exec('SELECT COUNT(*) AS n FROM rooms').toArray()[0].n) >= maxRooms) return 'full';
    if (current && !takeover && (current.status === 'closed' || Number(current.seq) >= room.seq)) return true;
    this.sql.exec(`INSERT INTO rooms (id,token,seq,peer,name,occupied,capacity,locked,status,expires)
      VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET token=excluded.token,seq=excluded.seq,peer=excluded.peer,name=excluded.name,occupied=excluded.occupied,
      capacity=excluded.capacity,locked=excluded.locked,status=excluded.status,expires=excluded.expires`,
    room.id, room.token, room.seq, room.peer, room.name, room.occupied, room.capacity,
    room.locked ? 1 : 0, room.status, now + expiry);
    return true;
  }
}

const states = ['waiting', 'replacement', 'playing', 'hidden', 'closed'];
const secret = /^[a-f0-9]{48}$/;
const peerName = /^[A-Za-z0-9_-]{8,80}$/;
const maxBody = 2048;

function valid(data: Partial<Listing> | null): data is Listing {
  if (!data || typeof data !== 'object') return false;
  const { id, token, seq, peer, name, occupied, capacity, locked, status } = data;
  return typeof id === 'string' && secret.test(id) && typeof token === 'string' && secret.test(token)
    && Number.isSafeInteger(seq) && seq! >= 1
    && typeof peer === 'string' && peerName.test(peer)
    && typeof name === 'string' && name.trim() !== '' && name.length <= 32
    && Number.isInteger(capacity) && capacity! >= 2 && capacity! <= 4
    && Number.isInteger(occupied) && occupied! >= 1 && occupied! <= capacity!
    && (data.previous === undefined || typeof data.previous === 'string' && secret.test(data.previous))
    && typeof locked === 'boolean'
    && typeof status === 'string' && states.includes(status)
    && !(['waiting', 'replacement'].includes(status) && occupied === capacity);
}

// 正式環境由 Durable Object 的遠端代理提供，每個呼叫都是非同步的。
type RemoteDirectory = {
  [K in 'list' | 'peer' | 'write']: (...args: Parameters<RoomDirectory[K]>) => Promise<ReturnType<RoomDirectory[K]>>;
};

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBody) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

export async function lobbyResponse(request: Request, directory: RoomDirectory | RemoteDirectory) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: preflight });
  const lookup = /^\/api\/rooms\/([^/]+)$/.exec(url.pathname);
  if (url.pathname !== '/api/rooms' && !lookup) return json({ error: '找不到此服務' }, 404);
  if (request.method === 'GET') {
    if (lookup) {
      const peer = secret.test(lookup[1]) ? await directory.peer(lookup[1]) : null;
      return peer ? json({ peer }) : json({ error: '找不到房間' }, 404);
    }
    const ids = url.searchParams.getAll('reconnect').slice(0, 10).filter(id => secret.test(id));
    return json(await directory.list(ids));
  }
  if (request.method !== 'POST' || lookup) return json({ error: '不支援的請求' }, 405);
  const text = await readBody(request);
  if (text === null) return json({ error: '請求資料過長' }, 413);
  let data: Partial<Listing> | null;
  try { data = JSON.parse(text); } catch { return json({ error: '無法讀取房間資料' }, 400); }
  if (!valid(data)) return json({ error: '房間資料有誤' }, 400);
  const written = await directory.write(data);
  if (written === 'full') return json({ error: '大廳房間已滿，請稍後再試' }, 503);
  if (!written) return json({ error: '無法更新此房間' }, 403);
  return json({ ok: true });
}
