/** 光的顏色和飛散的形狀：雷、火、冰、暗。 */
export type Tone = 'thunder' | 'fire' | 'ice' | 'dark';

/** 召喚演出要知道的事。夥伴加入和抽卡都交這一份。 */
export interface Show {
  /** 角色代號，要有大立繪（`src/assets/portraits/<代號>`）。 */
  readonly who: string;
  /** 名字上面那一行，例如職業。 */
  readonly title: string;
  /** 現身時說的一句話。 */
  readonly line: string;
  readonly tone: Tone;
  /** 名字下面的星星，3～5 顆。沒寫就不顯示，光也照屬性的顏色。 */
  readonly rarity?: 3 | 4 | 5;
}

/** 夥伴加入：召喚之後接一段自我介紹。放在 `people/<角色>.ts`，沒有這一份的角色照舊用公告卡。 */
export interface Joining extends Show {
  /** 自我介紹的劇本代號。 */
  readonly story: string;
}
