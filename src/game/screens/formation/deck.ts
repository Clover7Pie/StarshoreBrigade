// 甲板上四個站位的銅盤：在哪裡、亮多少。編成畫面寫，3D 場景每格讀。
export interface Dial { x: number; z: number; /** 有人能站。 */ open: number; /** 正在看的這一位。 */ chosen: number; /** 拖到這裡放開就會換過來。 */ aimed: number }
export const dials: readonly Dial[] = Array.from({ length: 4 }, () => ({ x: 0, z: 0, open: 0, chosen: 0, aimed: 0 }));

/** 甲板的鏡位。站位要在鏡頭到位之前就算好，所以放在這裡給兩邊用。 */
export const shot = { at: [0, 1.62, 7.2], look: [0, 1.35, -3], fov: 36 } as const;
/** 出戰的人站前面，待命的站後面一點。 */
export const front = 0, back = -1.35;
/** 畫面左右 fraction（0～1）的地方，在地面 z 處是 x 多少公尺。 */
export const across = (fraction: number, aspect: number, z: number) => (fraction * 2 - 1) * Math.tan(shot.fov * Math.PI / 360) * aspect * (shot.at[2] - z);
/** z = 0 的地方，畫面高度是幾公尺。 */
export const span = 2 * Math.tan(shot.fov * Math.PI / 360) * shot.at[2];
