/** 自動彙整的東西都有代號；`placeholder` 是別張票完成前的替代品，遇到同代號的正式版就讓位。 */
export interface Collected { readonly id: string; readonly placeholder?: boolean }

/**
 * 把「一個資料夾一份」的模組收成一張表。
 * 代號要和資料夾同名，撞號就直接報錯，不會有人不小心蓋掉別人的內容。
 */
export function collect<T extends Collected>(what: string, modules: Readonly<Record<string, T>>): ReadonlyMap<string, T> {
  const all = new Map<string, T>();
  for (const [path, item] of Object.entries(modules)) {
    if (!item?.id) throw Error(`${what}沒有代號：${path}`);
    if (!path.includes(`/${item.id}/`)) throw Error(`${what}的代號要和資料夾同名：${item.id}（${path}）`);
    const known = all.get(item.id);
    if (known && !known.placeholder && !item.placeholder) throw Error(`${what}重複：${item.id}`);
    if (!known || known.placeholder) all.set(item.id, item);
  }
  return all;
}

/** 延後載入的程式沒拿到。有些瀏覽器會記住失敗，同一頁再試也沒用，要重新整理。 */
export class CodeMissing extends Error {}

/** 需要時才載入的內容（劇本、首領）：資料夾名稱就是代號。 */
export function collectLazy<T>(modules: Readonly<Record<string, () => Promise<T>>>): ReadonlyMap<string, () => Promise<T>> {
  return new Map(Object.entries(modules).map(([path, load]) =>
    [path.split('/').at(-2)!, () => load().catch(cause => { throw new CodeMissing('程式沒載到：' + path, { cause }); })]));
}
