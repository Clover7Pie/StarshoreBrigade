import type { PlaceId } from './places';

/** 玩家從哪一棟建築離開港口的，回來時從那裡拉回鏡頭。null 是直接進港口。 */
export const trip: { away: PlaceId | null } = { away: null };
