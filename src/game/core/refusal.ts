/** 指令不能用的原因，和給玩家看的短句（12 字內）。代號會被介面拿來判斷，不要改名。 */
export const refusalText = {
  // 時機
  'no-seat': '找不到這個位置',
  'wave-running': '這一波還沒打完',
  settling: '正在結算，請稍候',
  'wave-over': '這一波已經結束',
  'boss-down': '首領已經倒下',
  'hunt-won': '已經打贏了',
  fallen: '有人倒下了',
  busy: '等這一招播完',
  stopped: '這一波已經收招',
  // 操作者
  'cpu-seat': '現在由電腦操作',
  aiming: '先選好要斬的牌',
  'leader-fixed': '主將不能換手',
  'already-manual': '已經由你操作',
  'already-cpu': '已經由電腦操作',
  // 配對
  'pick-two': '請選兩張牌',
  'pick-one': '請選一張牌',
  'card-locked': '不能配，連消或援護斬破冰',
  'no-match': '這兩張不能配',
  'no-pair': '沒有能配的牌',
  'pair-first': '先配一對牌',
  'pairs-left': '還有牌可以配',
  'pairs-done': '這一波不能再配對',
  // 主動技
  charging: '能量還沒滿',
  'low-health': '血量不夠',
  'no-thunder': '手上沒有雷牌',
  'thunder-locked': '雷牌都被冰封了',
  'no-ice': '手上沒有冰牌',
  'no-fire': '首領沒有火牌',
  // 守備
  'ward-used': '護符已經用過了',
  'already-safe': '已經守住了',
  'too-many': '剩下的牌太多了',
  'not-safe': '還沒守住，不能追擊',
  continuing: '已經選了繼續配對',
  // 援護
  'aid-used': '援護已經用過了',
  alone: '沒有隊友可以幫忙',
  'no-helper': '還沒有隊友守住',
  'aid-busy': '隊友正在選牌',
  'nobody-waiting': '沒有隊友在等援護',
} as const satisfies Record<string, string>;
export type Refusal = keyof typeof refusalText;
export const describeRefusal = (code: Refusal): string => refusalText[code];
