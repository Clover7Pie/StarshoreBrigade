// 站位。橫向用畫面比例，手機和電腦看起來一樣；z 越大越靠近鏡頭、疊在越前面。
/** 平常站哪裡。第一個是玩家操作的那位，其餘照席位順序。 */
export interface Station { readonly across: number; readonly z: number; readonly tall: number }
const lead: Station = { across: .435, z: 1.35, tall: 2.5 };
const others: readonly (readonly Station[])[] = [
  [],
  [{ across: .30, z: .1, tall: 2.4 }],
  [{ across: .325, z: -.25, tall: 2.35 }, { across: .225, z: .85, tall: 2.35 }],
  [{ across: .334, z: -.55, tall: 2.3 }, { across: .257, z: .75, tall: 2.35 }, { across: .184, z: -.35, tall: 2.3 }],
];
/** 四個席位各站哪裡。me 是玩家操作的席位。 */
export function stations(crew: number, me: number): Station[] {
  let next = 0;
  return Array.from({ length: crew }, (_, seat) => seat === me ? lead : others[crew - 1]![next++]!);
}

/** 衝上去之後站在首領的哪裡：離首領中心多遠、離地多高。同時出招時才不會疊在一起。 */
export interface Perch { readonly x: number; readonly z: number; readonly lift: number }
const front: Perch = { x: -3.45, z: 1.35, lift: 0 };
const around: readonly Perch[] = [{ x: -2.35, z: .35, lift: 1.3 }, { x: -.55, z: .75, lift: .15 }, { x: -.75, z: .2, lift: 1.55 }];
export function perches(crew: number, me: number): Perch[] {
  let next = 0;
  return Array.from({ length: crew }, (_, seat) => seat === me ? front : around[next++]!);
}
/** 首領站哪裡，以及腳底到最高點幾公尺。 */
export const foeSpot = { across: .71, z: -1.1, height: 4.3 } as const;
