/** 首領某一階畫到哪裡，以身高為 1：腳底中線往左、往右、腳底往上。 */
export interface Reach { readonly left: number; readonly right: number; readonly up: number }

/** 第一階至少是第四階的幾成高，中間兩階平均遞增。有的首領越後面長得越高，全部用第四階的比例，第一階會小得像小動物。 */
const first = .75;

/**
 * 把整隻放進大圖框：`height` 是第四階的身高，`stature` 是各階再放大幾倍，`shift` 是腳底中線往右挪多少，四階都完整。
 * `tall`、`room` 是框裡腳底以上和左右的空間，和 `height` 同單位。
 */
export function fitted(reaches: readonly Reach[], tall: number, room: number): { readonly height: number; readonly stature: readonly number[]; readonly shift: number } {
  const last = reaches.length - 1, most = ({ left, right, up }: Reach) => Math.min(tall * .95 / up, room * .95 / (left + right)), top = reaches[last]!;
  const height = Math.min(tall * .9, room * .56, most(top)), small = reaches[0]!.up < top.up * first;
  const heights = reaches.map((reach, i) => i === last ? height : Math.min(most(reach), small ? height * top.up * (first + (1 - first) * i / last) / reach.up : height));
  const left = Math.max(...reaches.map((reach, i) => reach.left * heights[i]!)), right = Math.max(...reaches.map((reach, i) => reach.right * heights[i]!));
  // 左右是四階一起置中，換階時腳才不會滑走；這樣排不下就整隻再縮一點。
  const fit = Math.min(1, room * .95 / (left + right));
  return { height: height * fit, stature: heights.map(one => one / height), shift: (left - right) / 2 * fit };
}
