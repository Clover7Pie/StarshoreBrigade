// 規則時間（毫秒）。每種出招佔多久是固定資料，採舊版「完整演出」的節奏，和畫面播多快無關。
// 電腦隊友等自己的出招播完才想下一步，所以改這裡的任何一個數字都會改變出手先後與勝負。
export const tempo = {
  /** 主動技、援護斬與跨排連動出手前的準備。 */
  cutIn: 225,
  /** 牌合攏到命中。連數越高越快。 */
  collapse: (depth: number) => Math.max(83, 148 - depth * 10),
  /** 命中後到下一連。 */
  follow: (depth: number) => Math.max(98, 190 - depth * 12) + 60,
  crack: 285,
  moonBreak: 510,
  flames: 360,
  shield: 350,
  rage: 350,
  ward: 420,
  pursuit: 355,
  /** 收招結算：全員停手、冰晶反擊、全隊合擊、咆哮。 */
  gather: 220,
  counter: 365,
  teamHit: 360,
  roar: 790,
  /** 電腦想下一步。錯開第一次起手，之後各自連消。 */
  think: (seat: number, moved: boolean) => moved ? 580 + 55 * seat : 480 + 390 * seat,
};
