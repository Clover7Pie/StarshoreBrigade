// 這個瀏覽器記住的連線資料：自己的 ID 與顏色，以及各房間的重連憑證。
import type { SeatTrip } from './arena';
import { clampName, colorNames, randomName } from './identity';

const storeKey = 'starshore-online-profile';
export type Mine = { name: string; color: number };
export function loadMine(): Mine {
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) ?? 'null');
    const name = typeof saved?.name === 'string' ? clampName(saved.name) : '';
    if (name && Number.isInteger(saved.color) && saved.color >= 0 && saved.color < colorNames.length) {
      return { name, color: saved.color };
    }
  } catch { /* 沒有可用的紀錄就當作第一次進來 */ }
  // 第一次進來：隨機動物名與顏色，讓玩家不必先想名字。
  const fresh = { name: randomName(), color: Math.floor(Math.random() * colorNames.length) };
  saveMine(fresh);
  return fresh;
}
export function saveMine(mine: Mine) {
  try { localStorage.setItem(storeKey, JSON.stringify(mine)); } catch { /* 無法儲存就只用這一次 */ }
}

// ── 重連憑證 ──
// 只存在這個瀏覽器，以房間為單位；席位被別人接手或房間結束後作廢。討伐收穫的進度一併記著，
// 重連回來才不會把已經領過的素材再領一次。
const seatPrefix = 'starshore-online-seat:';
export type Seat = { credential: string; trip: SeatTrip | null; /** trip 是哪一場的。房間可以連打好幾場。 */ seed: number; at: number };
export function loadSeat(code: string): Seat | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(seatPrefix + code) ?? 'null');
    if (value && typeof value.credential === 'string' && value.credential) {
      const { trip } = value, known = trip && typeof trip.id === 'string' && trip.id && Number.isInteger(trip.paid);
      return { credential: value.credential, trip: known ? { id: trip.id, paid: trip.paid, won: trip.won === true, skip: trip.skip === true } : null, seed: Number(value.seed), at: Number(value.at) || 0 };
    }
  } catch { /* 讀不到就當作沒有憑證 */ }
  return undefined;
}
export function saveSeat(code: string, seat: Seat) {
  try { localStorage.setItem(seatPrefix + code, JSON.stringify(seat)); } catch { /* 存不了就只有這一次連線有效 */ }
}
export function forgetSeat(code: string) {
  try { localStorage.removeItem(seatPrefix + code); } catch { /* 沒有可清的 */ }
}
export function heldSeats(): string[] {
  const found: [string, number][] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? '';
      if (!key.startsWith(seatPrefix)) continue;
      const seat = loadSeat(key.slice(seatPrefix.length));
      if (seat) found.push([key.slice(seatPrefix.length), seat.at]);
    }
  } catch { /* 沒有可讀的 */ }
  return found.sort((a, b) => b[1] - a[1]).slice(0, 10).map(([code]) => code);
}
export const newTrip = (): SeatTrip => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), paid: 0, won: false, skip: false });
/** 把這一場的行程記在憑證旁邊，重連回來才接得上。 */
export function keepTrip(code: string, seed: number, trip: SeatTrip) {
  const seat = loadSeat(code);
  if (seat) saveSeat(code, { ...seat, trip, seed });
}
