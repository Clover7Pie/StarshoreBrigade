import type { Bone } from './rig';

export type Face = 'normal' | 'closed' | 'half' | 'shout' | 'hurt' | 'focus';
export type Hand = 'relax' | 'claw' | 'fist' | 'vsign' | 'palm' | 'tongs';
/** 可以拿來換掉劍的道具。 */
export type Tool = 'hammer';
/** 不是每位角色都有的表情和手型，沒畫的時候用哪一張代替。 */
export const instead: Readonly<Partial<Record<Face | Hand, Face | Hand>>> = { focus: 'normal', palm: 'relax', tongs: 'fist' };

/**
 * 動作能控制的數值，和它帶動的骨頭。動作檔只能寫這些名稱。
 * 位置是骨架像素；手臂、頭和劍的角度是畫面上的絕對角度，好寫也好讀；軀幹是相對角度。
 */
export const channels = {
  // 骨盆的位移與角度、胸口相對骨盆的角度、轉體（-1～1）、身體拉長壓扁
  x: 'hip', y: 'hip', pel: 'hip', spine: 'chest', tw: 'chest', st: 'chest', br: 'chest',
  head: 'head', hx: 'head', hy: 'head', yaw: 'head', nod: 'head',
  // 近側手臂：肩膀位移、上臂與前臂的角度、透視縮短
  shx: 'shoulderN', shy: 'shoulderN', n1: 'elbowN', n2: 'wristN', l1: 'elbowN', l2: 'wristN',
  // 握劍的手臂連手帶劍畫在臉和前髮的哪一邊：0 在前面、1 在後面，中間值是兩種疊法淡入淡出
  tuck: 'wristN',
  // 遠側手臂，hr 是手掌相對前臂的角度
  f1: 'elbowF', f2: 'wristF', m1: 'elbowF', m2: 'wristF', hr: 'handF',
  // 劍的角度與長度縮放
  sw: 'sword', sl: 'sword', emit: 'sword',
  // 兩腳掌著地點的位移與轉角。y 是 0 就是踩在地上，那段時間 x 不能動
  nx: 'footN', ny: 'footN', nr: 'footN', fx: 'footF', fy: 'footF', fr: 'footF',
  // 移動的進度 0～1：身體、近側腳、遠側腳。實際走多遠由播放的人決定
  go: 'hip', goN: 'footN', goF: 'footF',
  // 風：衣物飄動的強度、額外的一陣風
  wind: 'chest', gust: 'chest',
} as const satisfies Record<string, Bone>;
export type Channel = keyof typeof channels;
export const channelNames = Object.keys(channels) as Channel[];
/** 走最短那一邊的角度。 */
export const angles: readonly Channel[] = ['n1', 'n2', 'f1', 'f2', 'sw', 'head', 'hr'];

export type Numbers = Record<Channel, number>;
export interface Pose extends Numbers { face: Face; hand: Hand; behind: boolean; tool: Tool | null }

/** 站姿：動作的起點和終點。動作檔裡寫 'S' 就是取這裡的值。 */
export const stance: Readonly<Numbers> = {
  x: 6, y: 40, pel: 3, spine: 2, tw: -.15, st: 1, br: 0, head: 1, hx: 0, hy: 0, yaw: .1, nod: 0,
  shx: 0, shy: 0, n1: 112, n2: 24, l1: .96, l2: .94, tuck: 0, f1: 74, f2: 36, m1: 1, m2: .98, hr: -14,
  sw: -46, sl: 1, emit: .7,
  nx: -14, ny: 0, nr: 0, fx: 26, fy: 0, fr: 0,
  go: 0, goN: 0, goF: 0, wind: 1, gust: 0,
};
