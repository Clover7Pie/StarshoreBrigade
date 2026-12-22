// 大廳的客戶端：列出房間、取得房主的連線識別碼、房主登記與關閉。
// 網址在建置時由 VITE_LOBBY_URL 指定；沒指定就代表連線共鬥尚未開放。
const endpoint: string = import.meta.env.VITE_LOBBY_URL ?? '';
export const lobbyAvailable = endpoint !== '';

export type RoomEntry = {
  id: string; name: string; occupied: number; capacity: number; locked: boolean; status: string;
};
export type Listing = RoomEntry & { token: string; seq: number; peer: string; previous?: string };

const timeout = () => AbortSignal.timeout(8000);

// reconnect 是這個瀏覽器持有重連憑證的進行中房間；大廳只對帶著房間 ID 的人顯示它們。
export type Reconnect = { id: string; name: string };
export async function listRooms(reconnectIds: string[] = []): Promise<{ rooms: RoomEntry[]; reconnect: Reconnect[] }> {
  const url = new URL(endpoint, location.href);
  for (const id of reconnectIds.slice(0, 10)) url.searchParams.append('reconnect', id);
  const response = await fetch(url, { signal: timeout() });
  if (!response.ok) throw Error('無法載入大廳');
  const body = await response.json();
  return { rooms: body.rooms, reconnect: Array.isArray(body.reconnect) ? body.reconnect : [] };
}

// 房間不在大廳（已關閉或過期）回傳 null，其他失敗才丟出錯誤。
export async function findHost(id: string): Promise<string | null> {
  const response = await fetch(new URL(endpoint + '/' + id, location.href), { signal: timeout() });
  if (response.status === 404) return null;
  if (!response.ok) throw Error('無法載入大廳');
  return (await response.json()).peer;
}

// 字串內容以 text/plain 送出，離開頁面時的 keepalive 才不需要預檢。
export async function writeRoom(listing: Listing | (Omit<Listing, 'status'> & { status: 'closed' }), closing = false) {
  const response = await fetch(new URL(endpoint, location.href), {
    method: 'POST', body: JSON.stringify(listing), ...(closing ? { keepalive: true } : { signal: timeout() }),
  });
  if (!response.ok) throw Object.assign(Error('無法更新大廳'), { status: response.status });
}
