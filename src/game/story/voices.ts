// 每個人怎麼說話。寫劇本前先看，tests/unit/story.test.ts 會照這份檢查。

export interface Voice {
  readonly style: string;
  /** 兩個標點之間最多幾個字，太長就不像這個人說的。 */
  readonly breath: number;
  /** 這個人不會說的。 */
  readonly never: readonly string[];
  /** 只有這個人會說的，別人說了就認錯人。 */
  readonly only: readonly string[];
}

export const voices: Readonly<Record<string, Voice>> = {
  chidori: { style: '急性子，短句、驚嘆號多，話沒想完就先說；被戳到會嘴硬。不大笑，不解釋道理。', breath: 11, never: ['其實', '因為', '總之'], only: ['我先上', '好了快走', '剛想的'] },
  homura: { style: '大嗓門，愛笑愛調侃，三句不離打鐵；叫千鳥「小閃電」。說明打法由她來。', breath: 13, never: ['嘻嘻', '對不起'], only: ['哈哈哈', '小閃電', '打鐵', '包在我身上', '慢著'] },
  yukino: { style: '一板一眼，每句都像在報告；玩笑和比喻全部當真，叫人加「閣下」。手機和新玩意一竅不通，但會認真背說明書。不撒嬌、不大叫。', breath: 12, never: ['哈哈', '耶', '啦', '超'], only: ['報告', '閣下', '失禮了'] },
  yozuki: { style: '話少，能兩個字就不說三個；毒舌但不罵人，常用「……」開頭。被問到故鄉和碎片就岔開。', breath: 10, never: ['！', '哈哈', '拜託'], only: ['風大，聽不見'] },
};

/** 誰都不說的：空話、翻譯腔，以及和設定不合的字眼（巨獸是被叫醒，不是被殺掉）。 */
export const banned = ['我們必須', '團結', '羈絆', '命運', '讓我們', '為了正義', '這就是', '的力量', '殺', '打死', '消滅', '怪物', '進行', '哦買'];
