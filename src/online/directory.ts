// 大廳的客戶端：列出房間、取得房主的連線識別碼、房主登記與關閉。
// 網址在建置時由 VITE_LOBBY_URL 指定；沒指定就代表連線共鬥尚未開放。
const endpoint: string = import.meta.env.VITE_LOBBY_URL ?? '';
export const lobbyAvailable = endpoint !== '';

export type RoomEntry = {
  id: string; name: string; occupied: number; capacity: number; locked: boolean; status: string;
};
export type Listing = RoomEntry & { token: string; seq: number; peer: string };

const timeout = () => AbortSignal.timeout(8000);

export async function listRooms(): Promise<RoomEntry[]> {
  const response = await fetch(new URL(endpoint, location.href), { signal: timeout() });
  if (!response.ok) throw Error('無法載入大廳');
  return (await response.json()).rooms;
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
  if (!response.ok) throw Error('無法更新大廳');
}
