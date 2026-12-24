import type { BuildingId } from './layout';

/** 港口畫面告訴場景「手指或滑鼠現在指著哪一棟」，場景讓它亮起來。 */
export const pointed: { at: BuildingId | null } = { at: null };
