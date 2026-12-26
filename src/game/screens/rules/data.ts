// 規則書的每一頁寫什麼、示意怎麼演。只算資料，不碰畫面。
// 消牌、扣血、首領機制一律呼叫規則本身的函式，規則改了示意會跟著改，改到演不通時 tests/unit/rules.test.ts 會擋下。
import { crabBattle } from '../../../hunt/bosses/crab/battle';
import { dragonBattle } from '../../../hunt/bosses/dragon/battle';
import { eclipseBattle } from '../../../hunt/bosses/eclipse/battle';
import { forestBattle } from '../../../hunt/bosses/forest/battle';
import { frostBattle } from '../../../hunt/bosses/frost/battle';
import { lavaBattle } from '../../../hunt/bosses/lava/battle';
import { sandBattle } from '../../../hunt/bosses/sand/battle';
import { stoneBattle } from '../../../hunt/bosses/stone/battle';
import { thunderBattle } from '../../../hunt/bosses/thunder/battle';
import { maxCharge } from '../../../hunt/balance';
import { type AttackKind, applyHit, attackDamage, type BossBattle, type Encounter, formHP, spellAt } from '../../../hunt/encounter';
import { elementHit, waveDamage, type WaveDamage } from '../../../hunt/damage';
import { chargeAfter, followUp, type Hero, outside, outsideDamage, thunderTargets } from '../../../hunt/heroes';
import { bosses, type BossId } from '../../../hunt/roster';
import { cascade, partition, resolveMove, validPair, type Weapon } from '../../../hunt/rules';
import { baseDefense } from '../../../hunt/wave';
import { bindWeb, queueWebTargets } from '../../../hunt/web-links';

/** 示意裡的隊伍是兩人，首領血量照兩人局。 */
export const demoCrew = 2;
/** 護符多守的格數（`core/battle.ts` 的 wardBonus，沒有匯出）。 */
export const wardCells = 3;

export interface Card { readonly id: number; readonly color: number; readonly mark?: string; readonly by?: 'sword' | 'surge' }
export interface HandScene { readonly cards: readonly Card[]; readonly defense?: number; readonly picked?: readonly number[]; readonly owner?: string }
export interface Scene {
  readonly hands?: readonly HandScene[];
  /** 首領小圖站在牌下面挨打；`hurt` 是這一步打掉的血。 */
  readonly foe?: { readonly hurt?: number };
  /** 首領資訊列。`next` 要顯示下一招，`deck` 要顯示牌陣鈕。 */
  readonly boss?: { readonly life: number; readonly form: number; readonly deck?: number; readonly next?: boolean };
  /** 血量。`lose` 是照現在的牌面收招會扣的。 */
  readonly hp?: { readonly now: number; readonly lose?: number };
  /** 框外還要消幾張；0 是守住。 */
  readonly guard?: number;
  readonly button?: { readonly kind: 'chase' | 'ward' | 'skill' | 'aid' | 'retry'; readonly lit?: boolean };
  readonly charge?: number;
  readonly faces?: readonly { readonly hero: Hero; readonly note?: string; readonly tone?: 'good' | 'bad' }[];
  /** 場上的一句大字。 */
  readonly pop?: { readonly text: string; readonly tone?: 'good' | 'bad' };
  /** 畫面上方的小牌子，例如天象、目標。 */
  readonly tag?: string;
  /** 手指點哪裡：某一排的某張牌，或按鈕。 */
  readonly finger?: { readonly hand: number; readonly card: number } | 'button' | 'deck';
}
export interface Frame extends Scene {
  readonly ms: number;
  /** 示意裡的一句話，也是螢幕閱讀器唸的這一步。 */
  readonly say: string;
  /** 減少動態時畫成靜態格的幾步。 */
  readonly still?: boolean;
}
export interface Demo { readonly boss: BossId; readonly frames: readonly Frame[] }

export interface Page {
  readonly id: string;
  /** 目錄上的兩到四個字。 */
  readonly name: string;
  readonly icon: string;
  /** 一到兩句。 */
  readonly text: string;
  readonly demo: () => Demo;
}

export const deal = (colors: readonly number[], marks: Readonly<Record<number, string>> = {}): Card[] =>
  colors.map((color, id) => marks[id] ? { id, color, mark: marks[id]! } : { id, color });
const colorsOf = (cards: readonly Card[]) => cards.map(card => card.color);
export const fire = 0, ice = 1, thunder = 2, dark = 3;
const colorName = ['火', '冰', '雷', '暗'];

/** 消掉一兩張牌之後，每一連各剩哪些牌。順序和戰鬥相同（`cascade`）。 */
export function collapse(cards: readonly Card[], first: number, second?: number) {
  const colors = colorsOf(cards);
  const at = (id: number) => cards.findIndex(card => card.id === id);
  const steps = cascade(colors, at(first), second === undefined ? undefined : at(second));
  const gone = new Set<number>();
  return steps.map(step => {
    for (const i of step) gone.add(i);
    return cards.filter((_, i) => !gone.has(i));
  });
}

/** 一招每一連打掉的血：和戰鬥一樣照弱點抗性換算，零頭留到同一波的下一擊（`wave` 會記住）。 */
export function blows(wave: WaveDamage, cards: readonly Card[], first: number, second?: number, { skill = false, previous = 0 } = {}) {
  const at = (id: number) => cards.findIndex(card => card.id === id);
  const colors = colorsOf(cards), steps = cascade(colors, at(first), second === undefined ? undefined : at(second));
  return resolveMove(colors, steps, skill, previous).hits.map(hit => elementHit(wave, hit).points);
}

type Base = Omit<Scene, 'hands' | 'finger' | 'pop'> & { readonly hand: Omit<HandScene, 'cards' | 'picked'> };
/** 手指點一張、再點一張，牌飛走、合攏、連下去。傳回每一步和剩下的牌。 */
function tapPair(cards: readonly Card[], a: number, b: number, base: Base, says: { a: string; b: string },
    { pop = (chain: number) => chain > 1 ? chain + ' 連！' : '打中！', live = () => ({}), hurt }:
    { pop?: (chain: number) => string; live?: (cards: readonly Card[]) => Omit<Scene, 'hands'>; hurt?: readonly number[] } = {}) {
  const { hand, ...rest } = base;
  const rows = (list: readonly Card[], picked: readonly number[] = []) => [{ ...hand, cards: list, picked }];
  const after = collapse(cards, a, b);
  const frames: Frame[] = [
    { ...rest, ms: 1100, say: says.a, hands: rows(cards), finger: { hand: 0, card: a } },
    { ...rest, ms: 1100, say: says.b, hands: rows(cards, [a]), finger: { hand: 0, card: b }, still: true },
    ...after.map((left, i): Frame => ({ ...rest, ms: 800, say: pop(i + 1), hands: rows(left), pop: { text: pop(i + 1) }, ...hurt ? { foe: { hurt: hurt[i]! } } : {} })),
  ];
  return { frames: frames.map(frame => ({ ...frame, ...live(frame.hands![0]!.cards) })), left: after.at(-1)! };
}

// ── 十個概念 ──

function pairDemo(): Demo {
  const cards = deal([ice, fire, thunder, ice, dark, fire, thunder, dark]), wave = waveDamage(bosses.crab), foe = {};
  const one = tapPair(cards, 0, 3, { hand: {}, foe }, { a: '點一張冰牌', b: '再點另一張冰牌' }, { hurt: blows(wave, cards, 0, 3) });
  // 千鳥每波第二對：雷牌配任何牌。
  const bolt = one.left.find(card => card.color === thunder)!, other = one.left.find(card => card.color === dark)!;
  const at = (card: Card) => one.left.indexOf(card);
  if (!validPair(colorsOf(one.left), at(bolt), at(other), true)) throw Error('引雷示意配不起來');
  const surge = one.left.map(card => card === bolt ? { ...card, by: 'surge' as const } : card);
  const two = tapPair(surge, bolt.id, other.id, { hand: {}, foe }, { a: '千鳥的第二對：雷牌', b: '可以配任何顏色' }, { hurt: blows(wave, surge, bolt.id, other.id) });
  // 換了劍，第一對能配不同色。
  const blade: Weapon = 'crab';
  const next = deal([fire, ice, dark, thunder, fire, dark]).map((card, i) => i < 2 ? { ...card, by: 'sword' as const } : card);
  if (!validPair(colorsOf(next), 0, 1, false, blade)) throw Error('劍技示意配不起來');
  const three = tapPair(next, 0, 1, { hand: {}, foe }, { a: '有些劍，第一對能配異色', b: `例如${bosses.crab.blade}配相鄰兩張` }, { hurt: blows(waveDamage(bosses.crab), next, 0, 1) });
  return { boss: 'crab', frames: [...one.frames, ...two.frames, ...three.frames] };
}

/** 連消示意：消掉中間一對雷牌，兩邊接上的牌自己再消。 */
export const chainCards = deal([ice, fire, thunder, thunder, fire, ice, dark, fire]);
function chainDemo(): Demo {
  const { frames } = tapPair(chainCards, 2, 3, { hand: {}, foe: {} }, { a: '點中間這對雷牌', b: '消掉它們' },
    { pop: chain => chain === 1 ? '消掉一對' : chain + ' 連！自己接著消', hurt: blows(waveDamage(bosses.crab), chainCards, 2, 3) });
  return { boss: 'crab', frames: frames.map((frame, i) => i === frames.length - 1 ? { ...frame, ms: 2000, still: true } : frame) };
}

const hearts = 8;
const defender = (cards: readonly Card[], defense: number = baseDefense) =>
  ({ hero: 'chidori' as const, row: colorsOf(cards), defense, health: hearts });
/** 照這副牌收招：框外幾張、扣幾血。 */
export const stand = (cards: readonly Card[], defense: number = baseDefense) =>
  ({ guard: outside(defender(cards, defense)), hp: { now: hearts, lose: outsideDamage(defender(cards, defense)) } });

function guardDemo(): Demo {
  const cards = deal([fire, ice, thunder, fire, dark, ice, thunder, dark, fire, ice]);
  const hand = { defense: baseDefense }, foe = {};
  const one = tapPair(cards, 0, 3, { hand, foe }, { a: '藍框裡有 6 格', b: '先配一對' }, { live: stand });
  const mid = stand(one.left);
  const two = tapPair(one.left, 1, 5, { hand, foe }, { a: `框外 ${mid.guard} 張，收招會扣 ${mid.hp.lose} 血`, b: '再配一對，消進框裡' }, { live: stand });
  const end = stand(two.left);
  return { boss: 'crab', frames: [
    ...one.frames.map(frame => ({ ...frame, still: false })),
    ...two.frames.map((frame, i) => i ? frame : { ...frame, ms: 2200, still: true }),
    { ms: 2400, still: true, say: '全部進框，一滴血都不扣', foe, hands: [{ ...hand, cards: two.left }], ...end, pop: { text: '守住了！', tone: 'good' } },
  ] };
}

function followDemo(): Demo {
  const cards = deal([ice, fire, thunder, ice, dark, fire, thunder, dark]), wave = waveDamage(bosses.crab);
  const hand = { defense: baseDefense };
  const one = tapPair(cards, 0, 3, { hand, foe: {} }, { a: '第一對就守得住', b: '配下去' }, { live: list => ({ guard: stand(list).guard }), hurt: blows(wave, cards, 0, 3) });
  const removed = colorsOf(cards).filter((_, i) => i === 0 || i === 3);
  const hit = elementHit(wave, followUp('chidori', removed, false)).points;
  const rest = { hands: [{ ...hand, cards: one.left }], guard: stand(one.left).guard };
  return { boss: 'crab', frames: [
    ...one.frames,
    { ...rest, ms: 1500, say: '守住了，自動追擊', foe: {}, button: { kind: 'chase', lit: true }, finger: 'button', still: true },
    { ...rest, ms: 1800, say: `剛消掉的 ${removed.length} 張再打一次`, foe: { hurt: hit }, button: { kind: 'chase' }, pop: { text: '追擊！', tone: 'good' }, still: true },
    { ...rest, ms: 2400, say: '兩對都配掉就不能追擊', foe: {}, button: { kind: 'chase' } },
  ] };
}

/** 每個人的充能顏色就是自己的屬性。 */
function skillDemo(): Demo {
  const cards = deal([thunder, ice, thunder, fire, thunder, fire, dark, ice]), wave = waveDamage(bosses.crab);
  const meter = maxCharge - 2;
  const one = tapPair(cards, 0, 2, { hand: {}, charge: meter, foe: {} }, { a: '千鳥消掉雷牌會充能', b: '消兩張雷牌' }, { hurt: blows(wave, cards, 0, 2) });
  const full = chargeAfter(meter, [thunder, thunder], 'chidori');
  // 迅雷斬：斬掉一張雷牌（能接連消的優先），兩邊的火牌接上。
  const at = thunderTargets(colorsOf(one.left)).indices[0]!, bolt = one.left[at]!;
  const after = collapse(one.left, bolt.id), hurt = blows(wave, one.left, bolt.id, undefined, { skill: true, previous: 1 });
  // 戰鬥先扣掉整條充能，之後每一連消掉的雷牌照樣充回去。
  let charge = full - maxCharge, seen: readonly Card[] = one.left;
  return { boss: 'crab', frames: [
    ...one.frames.map((frame, i) => i < 2 ? frame : { ...frame, charge: full }),
    { ms: 1600, say: '充能滿了，按主動技', hands: [{ cards: one.left }], charge: full, foe: {}, button: { kind: 'skill', lit: true }, finger: 'button', still: true },
    ...after.map((left, i): Frame => {
      charge = chargeAfter(charge, colorsOf(seen.filter(card => !left.includes(card))), 'chidori');
      seen = left;
      return { ms: i === after.length - 1 ? 2400 : 900, say: i === after.length - 1 ? '斬掉的雷牌又充回能量' : i ? `${i + 1} 連！` : '迅雷斬：斬掉一張雷牌', hands: [{ cards: left }], charge,
        foe: { hurt: hurt[i]! }, button: { kind: 'skill' }, pop: { text: i ? `${i + 1} 連！` : '迅雷斬！', tone: 'good' }, still: i === after.length - 1 };
    }),
  ] };
}

function wardDemo(): Demo {
  const cards = deal([ice, dark, thunder, fire, dark, ice, thunder, fire]);
  const before = stand(cards), wide = baseDefense + wardCells, after = stand(cards, wide);
  return { boss: 'crab', frames: [
    { ms: 2200, say: `兩對用完，還差 ${before.guard} 張`, hands: [{ cards, defense: baseDefense }], ...before, button: { kind: 'ward' }, still: true },
    { ms: 1600, say: '護符亮了，按下去', hands: [{ cards, defense: baseDefense }], ...before, button: { kind: 'ward', lit: true }, finger: 'button' },
    { ms: 2600, say: `框多 ${wardCells} 格，守住了`, hands: [{ cards, defense: wide }], ...after, button: { kind: 'ward' }, pop: { text: '守住了！', tone: 'good' }, still: true },
  ] };
}

export const aidCards = deal([dark, fire, thunder, fire, ice, dark, ice]);
function aidDemo(): Demo {
  const hand = { defense: baseDefense, owner: '焰華的牌' }, cards = aidCards, before = stand(cards);
  const after = collapse(cards, 2), left = after.at(-1)!;
  const stuck = [{ hero: 'chidori' as const, note: '守住了', tone: 'good' as const }, { hero: 'homura' as const, note: '求援！', tone: 'bad' as const }];
  return { boss: 'crab', frames: [
    { ms: 2000, say: `焰華配完還差 ${before.guard} 張`, hands: [{ ...hand, cards }], faces: stuck, guard: before.guard, button: { kind: 'aid' }, still: true },
    { ms: 1500, say: '按援護斬', hands: [{ ...hand, cards }], faces: stuck, guard: before.guard, button: { kind: 'aid', lit: true }, finger: 'button' },
    { ms: 1500, say: '替她挑一張斬掉', hands: [{ ...hand, cards }], faces: stuck, guard: before.guard, finger: { hand: 0, card: 2 }, still: true },
    ...after.map((rest, i): Frame => ({ ms: 900, say: i ? `${i + 1} 連！` : '斬！', hands: [{ ...hand, cards: rest }], faces: stuck, guard: stand(rest).guard, pop: { text: i ? `${i + 1} 連！` : '斬！' } })),
    { ms: 2400, say: '守住了。這場的援護用掉了', hands: [{ ...hand, cards: left }], guard: stand(left).guard,
      faces: [stuck[0]!, { hero: 'homura', note: '得救', tone: 'good' }], button: { kind: 'aid' }, pop: { text: '守住了！', tone: 'good' }, still: true },
  ] };
}

export const gate = (form: number, id: BossId = 'crab') => formHP(form, demoCrew, id);
function evolveDemo(): Demo {
  const ore = bosses.crab.ore, names = bosses.crab.forms;
  return { boss: 'crab', frames: [
    { ms: 1600, say: '血條上的刻線是下一階', foe: {}, boss: { life: gate(1) + 40, form: 0 } },
    { ms: 2200, say: `打過刻線，這波結束換成「${names[1]}」`, foe: {}, boss: { life: gate(1) - 20, form: 1 }, pop: { text: '換招！', tone: 'bad' } },
    { ms: 2400, say: `拿到${ore} ×1，中途離開也保留`, foe: {}, boss: { life: gate(1) - 20, form: 1 }, pop: { text: `${ore} ×1`, tone: 'good' }, still: true },
    { ms: 1600, say: '第三階，血剩不多了', foe: {}, boss: { life: gate(3) + 20, form: 2 } },
    { ms: 2800, say: '一口氣打倒：第四階跳過，少打一波', foe: {}, boss: { life: 0, form: 2 }, pop: { text: '打倒！', tone: 'good' }, still: true },
  ] };
}

/** 牌陣存到這個張數，下一招開始多發（`encounter.ts` 的 bonusAt）。 */
export const deckFull = 40 * demoCrew;
function deckDemo(): Demo {
  const life = gate(0), cards = deal([fire, ice, thunder, fire, dark, ice]);
  const size = (count: number) => spellAt('crab', 0, demoCrew, count);
  const hit = resolveMove(colorsOf(cards), cascade(colorsOf(cards), 1, 5)).power;
  const one = tapPair(cards, 1, 5, { hand: {}, boss: { life, form: 0, deck: 30, next: true } }, { a: '打首領一下', b: '傷害會留在首領那裡' }, { pop: () => `牌陣 ＋${hit}` });
  return { boss: 'crab', frames: [
    ...one.frames.map((frame, i) => i < 2 ? frame : { ...frame, boss: { life: life - hit, form: 0, deck: 30 + hit, next: true } }),
    { ms: 2400, say: `右上角是牌陣張數，不是回合數`, boss: { life: life - hit, form: 0, deck: 30 + hit, next: true }, finger: 'deck', still: true },
    { ms: 1800, say: `下一招旁的數字：每人拿 ${size(30 + hit).size} 張`, boss: { life: life - hit, form: 0, deck: 30 + hit, next: true }, still: true },
    { ms: 2800, say: `牌陣太多：每人多拿 ${size(deckFull).bonus} 張`, boss: { life: life - 80, form: 0, deck: deckFull, next: true }, pop: { text: '追加！', tone: 'bad' }, still: true },
  ] };
}

function retryDemo(): Demo {
  const start = 5, lost = 3;
  const me = (hp: number, tone: 'good' | 'bad' = 'good') => [{ hero: 'chidori' as const, note: `${hp} 血`, tone }];
  return { boss: 'crab', frames: [
    { ms: 1800, say: `這波開始時有 ${start} 血`, hp: { now: start }, faces: me(start), button: { kind: 'retry' }, still: true },
    { ms: 1600, say: `打壞了，扣 ${lost} 血`, hp: { now: start - lost }, faces: me(start - lost, 'bad'), button: { kind: 'retry' }, pop: { text: `−${lost}`, tone: 'bad' } },
    { ms: 1500, say: '按「重試這波」', hp: { now: start - lost }, faces: me(start - lost, 'bad'), button: { kind: 'retry', lit: true }, finger: 'button' },
    { ms: 2600, say: `回到 ${start} 血，不是全滿`, hp: { now: start }, faces: me(start), button: { kind: 'retry' }, pop: { text: '回到這波開頭' }, still: true },
    { ms: 2400, say: '倒下時可選「從頭再打」補滿', hp: { now: hearts }, faces: me(hearts), pop: { text: '從頭再打', tone: 'good' }, still: true },
  ] };
}

export const concepts: readonly Page[] = [
  { id: 'pair', name: '配對', icon: 'pair', demo: pairDemo, text: '點兩張一樣顏色的牌，牌就飛出去打首領。每一波可以配兩對。' },
  { id: 'chain', name: '連消', icon: 'swords', demo: chainDemo, text: '消掉後，兩邊一樣的牌靠在一起，會自己接著消。連越多，打越痛。' },
  { id: 'guard', name: '防禦框', icon: 'shield', demo: guardDemo, text: '收招時，框外剩幾張牌就扣幾點血。消到全部進框就不痛。' },
  { id: 'follow', name: '追擊', icon: 'chase', demo: followDemo, text: '第一對就守住，剛消掉的牌會自動再打一次。主動技滿了、開了護盾，或設定改成「自己選」時，由你決定。' },
  { id: 'skill', name: '主動技', icon: 'thunder', demo: skillDemo, text: '消掉自己顏色的牌會充能。滿了就能按主動技，每個人招式不同。' },
  { id: 'ward', name: '護符', icon: 'charm', demo: wardDemo, text: '護符讓框多 3 格，一場只能用一次。打一對差 3 張內，或兩對打完沒守住，就會亮。' },
  { id: 'aid', name: '援護斬', icon: 'rescue', demo: aidDemo, text: '配完還沒守住，可以請守住的隊友幫忙斬一張。全隊一場只有一次。' },
  { id: 'evolve', name: '換階', icon: 'skip', demo: evolveDemo, text: '血扣過刻線，首領就換階、招更兇，你也拿到素材。一口氣打倒，後面的階段直接跳過。' },
  { id: 'deck', name: '牌陣', icon: 'deck', demo: deckDemo, text: '你打出的傷害會變成首領的牌，下一波發回給大家。存得太多，每人多拿幾張。' },
  { id: 'retry', name: '重試', icon: 'back', demo: retryDemo, text: '重試回到這一波開頭，血量也和當時一樣。想滿血重來，倒下時選「從頭再打」。' },
];

// ── 首領 ──

/** 照固定順序給的「亂數」，讓首領的開局標記落在示意要的位置。 */
const rolls = (...values: number[]) => { let i = 0; return () => values[i++] ?? 0; };
const board = (battle: BossBattle, form: number, hands: readonly (readonly number[])[], roll: () => number, wave = 1): Encounter => {
  let id = 0;
  const ctx: Encounter = { form, wave, rows: hands.map(hand => hand.map(color => ({ id: id++, color }))), pairs: hands.map(() => 0), counts: [0, 0, 0, 0, 0], pending: [], flags: {} };
  battle.setup?.(ctx, roll);
  return ctx;
};
const shown = (row: Encounter['rows'][number]): Card[] => row.map(({ id, color, mark }) => mark ? { id, color, mark: mark.icon } : { id, color });
/** 在首領的牌面上消一對（或一張），走完整串連消、傷害換算和首領的反應。 */
function hitOn(battle: BossBattle, ctx: Encounter, seat: number, a: number, b: number | undefined, wave: WaveDamage) {
  const row = ctx.rows[seat]!, at = (id: number) => row.findIndex(card => card.id === id);
  const ids = row.map(card => card.id), colors = row.map(card => card.color), kind: AttackKind = b === undefined ? 'skill' : ctx.pairs[seat] ? 'second' : 'first';
  const steps = cascade(colors, at(a), b === undefined ? undefined : at(b));
  const damage = attackDamage(battle, ctx, seat, kind, wave);
  let heal = 0;
  const results = steps.map((step, i) => {
    const points = elementHit(damage, { damage: partition(step.map(n => colors[n]!), i + 1) }).points;
    const effect = applyHit(battle, ctx, { seat, kind, depth: i + 1, ids: step.map(n => ids[n]!) }, 1);
    heal += effect.heal;
    return { cards: shown(ctx.rows[seat]!), points, scatter: effect.scatter };
  });
  return { results, heal };
}
/** 首領示意裡的消一對。沒有血條的頁面，傷害跳在下面的首領身上。 */
function tapBoss(battle: BossBattle, ctx: Encounter, a: number, b: number, base: Omit<Scene, 'hands' | 'finger' | 'pop'>, says: { a: string; b: string }, wave: WaveDamage) {
  const cards = shown(ctx.rows[0]!);
  const { results, heal } = hitOn(battle, ctx, 0, a, b, wave);
  const foe = base.boss ? {} : { foe: {} };
  const rows = (list: readonly Card[], picked: readonly number[] = []) => [{ cards: list, picked }];
  const frames: Frame[] = [
    { ...base, ...foe, ms: 1200, say: says.a, hands: rows(cards), finger: { hand: 0, card: a }, still: true },
    { ...base, ...foe, ms: 1000, say: says.b, hands: rows(cards, [a]), finger: { hand: 0, card: b } },
    ...results.map(({ cards: list, points }, i): Frame => ({ ...base, ...base.boss ? {} : { foe: { hurt: points } }, ms: 800, say: i ? `${i + 1} 連！` : '消掉了', hands: rows(list), pop: { text: i ? `${i + 1} 連！` : '打中！' } })),
  ];
  return { frames, left: results.at(-1)!.cards, heal, results, damage: results.reduce((sum, step) => sum + step.points, 0) };
}

/** 巨蟹示意的牌面。 */
export const crabCards = [dark, fire, ice, thunder, thunder, ice, fire, dark, ice, fire];
/** 照戰鬥的順序算牌陣：每一連先把打掉的點數加進去，再扣這一連震碎的張數。 */
export function crabTally(colors: readonly number[], a: number, b: number, deck: number) {
  const ctx = board(crabBattle, 0, [colors], rolls());
  const { results } = hitOn(crabBattle, ctx, 0, a, b, waveDamage(bosses.crab));
  let damage = 0;
  return results.map(step => {
    const added = deck + step.points, scattered = Math.min(step.scatter, added);
    damage += step.points;
    deck = added - scattered;
    return { cards: step.cards, deck, scattered, damage };
  });
}
function crabDemo(): Demo {
  const cards = deal(crabCards), life = gate(0, 'crab'), deck = 40;
  const steps = crabTally(crabCards, 3, 4, deck), end = steps.at(-1)!, scattered = steps.reduce((n, step) => n + step.scattered, 0);
  const boss = { life, form: 0, deck, next: true }, rows = (list: readonly Card[], picked: readonly number[] = []) => [{ cards: list, picked }];
  const after = { life: life - end.damage, form: 0, deck: end.deck, next: true };
  return { boss: 'crab', frames: [
    { ms: 1200, say: '一招打到 4 連', boss, hands: rows(cards), finger: { hand: 0, card: 3 }, still: true },
    { ms: 1000, say: '消這對雷牌', boss, hands: rows(cards, [3]), finger: { hand: 0, card: 4 } },
    ...steps.map((step, i): Frame => ({ ms: step.scattered ? 1800 : 900, say: step.scattered ? `震碎 ${step.scattered} 張，不然會更多` : '打出的傷害先進牌陣',
      boss: { life: life - step.damage, form: 0, deck: step.deck, next: true }, hands: rows(step.cards),
      pop: step.scattered ? { text: `震碎 ${step.scattered} 張！`, tone: 'good' } : { text: i ? `${i + 1} 連！` : '打中！' }, still: !!step.scattered })),
    { ms: 2600, say: `震碎 ${scattered} 張，不然會更多`, boss: after, hands: rows(end.cards), finger: 'deck' },
  ] };
}

export function dragonRoar(cracked: number) {
  const ctx = board(dragonBattle, 2, [[], []], rolls());
  ctx.flags.cracks = 0;
  for (let seat = 0; seat < cracked; seat++) dragonBattle.hit!(ctx, { seat, kind: 'follow', depth: 7, ids: [], cards: [], follow: true });
  return dragonBattle.finish!(ctx).roar ?? 0;
}
function dragonDemo(): Demo {
  const roar = dragonRoar(0);
  const faces = (a?: string, b?: string) => [{ hero: 'chidori' as const, note: a ?? '還沒', tone: a ? 'good' as const : 'bad' as const }, { hero: 'homura' as const, note: b ?? '還沒', tone: b ? 'good' as const : 'bad' as const }];
  const boss = { life: gate(2, 'dragon') - 20, form: 2 };
  return { boss: 'dragon', frames: [
    { ms: 2200, say: `第三階起咆哮，收招全員 −${roar}`, boss, faces: faces(), still: true },
    { ms: 1800, say: '一人打出 4 連，月亮裂開', boss, faces: faces('4 連'), pop: { text: '裂！' } },
    { ms: 2200, say: '另一人也追擊，合力破月', boss, faces: faces('4 連', '追擊'), pop: { text: '破月！', tone: 'good' }, still: true },
    { ms: 2200, say: '破月成功，這波不受咆哮傷害', boss, faces: faces('4 連', '追擊'), still: true },
  ] };
}

function lavaDemo(): Demo {
  const bomb = board(lavaBattle, 1, [[fire, ice, thunder, fire, dark, ice, thunder, dark]], rolls(0, .99));
  const cards = shown(bomb.rows[0]!), bombs = cards.filter(card => card.mark).map(card => card.id);
  const mate = cards.find(card => card.id !== bombs[0] && card.color === cards[bombs[0]!]!.color)!;
  const one = tapBoss(lavaBattle, bomb, bombs[0]!, mate.id, {}, { a: '牌上的💣是炸彈', b: '連炸彈一起消掉' }, waveDamage(bosses.lava));
  const loss = lavaBattle.finish!(bomb).losses![0]!;
  return { boss: 'lava', frames: [...one.frames,
    { ms: 3000, say: `收招時還剩的炸彈，扣 ${loss} 血`, foe: {}, hands: [{ cards: one.left }], hp: { now: hearts, lose: loss }, pop: { text: `💣 −${loss}`, tone: 'bad' }, still: true },
  ] };
}

export function frostBoard() { return board(frostBattle, 0, [[fire, ice, ice, fire, dark, thunder, dark]], rolls(0)); }
function frostDemo(): Demo {
  const ctx = frostBoard(), cards = shown(ctx.rows[0]!);
  const one = tapBoss(frostBattle, ctx, 1, 2, {}, { a: '上鎖的牌點不動', b: '改消旁邊的冰牌' }, waveDamage(bosses.frost));
  return { boss: 'frost', frames: [
    { ms: 1800, say: '冰封牌不能直接配', foe: {}, hands: [{ cards }], finger: { hand: 0, card: 0 }, pop: { text: '冰封中', tone: 'bad' }, still: true },
    ...one.frames.map(frame => ({ ...frame, still: false })),
    { ms: 3000, say: '連消接上，冰就破了', foe: {}, hands: [{ cards: one.left }], pop: { text: '破冰！', tone: 'good' }, still: true },
  ] };
}

function forestDemo(): Demo {
  const ctx = board(forestBattle, 1, [[fire, ice, thunder, fire, dark, ice, dark]], rolls(0, .99));
  const life = gate(2, 'forest') + 20;
  const one = tapBoss(forestBattle, ctx, 0, 3, { boss: { life, form: 1 } }, { a: '纏著藤蔓的牌有種子', b: '把種子消掉的話…' }, waveDamage(bosses.forest));
  const hit = { life: life - one.damage, form: 1 }, healed = { life: life - one.damage + one.heal, form: 1 };
  // 第二顆沒人碰，收招時由規則自己拿掉。
  forestBattle.finish!(ctx);
  return { boss: 'forest', frames: [...one.frames.map((frame, i) => i < 2 ? frame : { ...frame, boss: hit }),
    { ms: 3000, say: `巨鹿回 ${one.heal} 血，別急著消它`, hands: [{ cards: one.left }], boss: healed, pop: { text: `回血 ＋${one.heal}`, tone: 'bad' }, still: true },
    { ms: 1800, say: '另一顆不去碰它', hands: [{ cards: one.left }], boss: healed },
    { ms: 2800, say: '留到收招，種子自己枯萎', hands: [{ cards: shown(ctx.rows[0]!) }], boss: healed, pop: { text: '枯萎了', tone: 'good' }, still: true },
  ] };
}

export function thunderBoard() { return board(thunderBattle, 0, [[fire, ice, thunder, fire, dark, ice, thunder, dark], []], rolls(0, 0)); }
export function thunderGoal(ctx: Encounter) { return thunderBattle.hint!(ctx).replace(/^.*?　/, ''); }
function thunderDemo(): Demo {
  const ctx = thunderBoard(), goal = () => '目標　' + thunderGoal(ctx);
  const wave = waveDamage(bosses.thunder);
  const one = tapBoss(thunderBattle, ctx, 0, 3, { tag: goal() }, { a: '天鵬指定幾種顏色', b: '先消指定的火牌' }, wave);
  const half = goal();
  const two = tapBoss(thunderBattle, ctx, 1, 5, { tag: half }, { a: '全隊一起湊', b: '再消指定的冰牌' }, wave);
  const strike = thunderBattle.finish!(ctx).teamHit ?? 0;
  return { boss: 'thunder', frames: [...one.frames, ...two.frames.map(frame => ({ ...frame, still: false })),
    { ms: 3000, say: '湊齊了：天鵬墜落，收招追加合擊', hands: [{ cards: two.left }], tag: goal(), foe: { hurt: strike }, pop: { text: `合擊 ＋${strike}`, tone: 'good' as const }, still: true },
  ] };
}

export function sandBoard() { return board(sandBattle, 0, [[fire, ice, thunder, dark, fire, ice, dark, thunder]], rolls(.6, 0)); }
function sandDemo(): Demo {
  const ctx = sandBoard();
  const one = tapBoss(sandBattle, ctx, 0, 4, {}, { a: '箭頭牌踩在流沙上', b: '第一對消下去' }, waveDamage(bosses.sand));
  sandBattle.afterPair!(Object.assign(ctx, { pairs: [1] }), 0);
  return { boss: 'sand', frames: [...one.frames,
    { ms: 3200, say: '消完後，流沙上的牌換位置', foe: {}, hands: [{ cards: shown(ctx.rows[0]!) }], pop: { text: '流沙移動！' }, still: true },
  ] };
}

/** 蛛絲示意：自己那排第 1 張和隊友那排第 3 張連著。 */
export function silkBoard() {
  const ctx: Encounter = { form: 0, wave: 1, pairs: [0, 0], counts: [0, 0, 0, 0, 0], pending: [], flags: {},
    rows: [[fire, ice, fire, dark, thunder], [ice, dark, thunder, dark, fire]].map((hand, seat) => hand.map((color, i) => ({ id: seat * 5 + i, color }))) };
  bindWeb(ctx, 1, [0, 0], [1, 2]);
  return ctx;
}
function silkDemo(): Demo {
  const ctx = silkBoard(), mine = shown(ctx.rows[0]!), mate = shown(ctx.rows[1]!);
  const rows = (a: readonly Card[], b: readonly Card[], picked: readonly number[] = []) =>
    [{ cards: b, owner: '隊友' }, { cards: a, owner: '你', picked }];
  const removed = ctx.rows[0]!.filter(card => card.id === 0 || card.id === 2);
  const left = collapse(mine, 0, 2).at(-1)!;
  queueWebTargets({ ...ctx, rows: [ctx.rows[0]!.filter(card => !removed.includes(card)), ctx.rows[1]!] }, removed);
  const pulled = ctx.pending[0]!, after = collapse(mate, pulled);
  return { boss: 'silk', frames: [
    { ms: 1800, say: '同號的牌被蛛絲牽著', hands: rows(mine, mate), still: true },
    { ms: 1100, say: '點你的 ① 牌', hands: rows(mine, mate), finger: { hand: 1, card: 0 } },
    { ms: 1100, say: '和另一張火牌配對', hands: rows(mine, mate, [0]), finger: { hand: 1, card: 2 } },
    { ms: 1200, say: '你的牌消掉了', hands: rows(left, mate), still: true },
    ...after.map((list, i): Frame => ({ ms: 1100, say: i ? `隊友 ${i + 1} 連！` : '隊友的 ① 也被拉走', hands: rows(left, list), pop: { text: i ? `${i + 1} 連！` : '蛛絲連動！', tone: 'good' }, still: i === after.length - 1 })),
  ] };
}

export function stoneRate(kind: 'first' | 'second', pairs: number) {
  const ctx = board(stoneBattle, 0, [[]], rolls());
  ctx.pairs[0] = pairs;
  return stoneBattle.bonus!(ctx, 0, kind).percent ?? 0;
}
function stoneDemo(): Demo {
  const ctx = board(stoneBattle, 0, [[fire, ice, thunder, thunder, ice, fire, dark, dark]], rolls());
  const wave = waveDamage(bosses.stone);
  const one = tapBoss(stoneBattle, ctx, 0, 5, { tag: '岩甲完整' }, { a: '第一對打在岩甲上', b: '傷害比較小' }, wave);
  ctx.pairs[0] = 1;
  const two = tapBoss(stoneBattle, ctx, 2, 3, { tag: '岩甲已破' }, { a: '破甲後，第二對更痛', b: '大招留到這裡' }, wave);
  return { boss: 'stone', frames: [
    ...one.frames,
    { ms: 1800, say: '第一對的傷害被岩甲擋掉一些', foe: {}, hands: [{ cards: one.left }], tag: '岩甲完整', pop: { text: '被擋住…', tone: 'bad' }, still: true },
    ...two.frames.map(frame => ({ ...frame, still: false })),
    { ms: 2600, say: '破甲後，下一擊傷害更高', foe: {}, hands: [{ cards: two.left }], tag: '岩甲已破', pop: { text: '重擊！', tone: 'good' }, still: true },
  ] };
}

export function eclipseBoost(wave: number) {
  const ctx = board(eclipseBattle, 0, [[]], rolls(), wave);
  const { elements = [] } = eclipseBattle.bonus!(ctx, 0, 'first');
  return { name: eclipseBattle.stageState!(ctx) === 'sun' ? '日蝕' : '月蝕', colors: elements.flatMap((n, color) => n ? [color] : []), rate: Math.max(...elements) };
}
function eclipseDemo(): Demo {
  const step = (wave: number): Frame => {
    const { name, colors } = eclipseBoost(wave), label = colors.map(color => colorName[color]).join('、');
    return { ms: 2800, say: `第 ${wave} 波${name}：${label}牌打更痛`, foe: {}, tag: `${name}　${label}變強`,
      hands: [{ cards: deal([fire, ice, thunder, dark, fire, ice, thunder, dark]), picked: deal([fire, ice, thunder, dark, fire, ice, thunder, dark]).filter(card => colors.includes(card.color)).map(card => card.id) }],
      pop: { text: name + '！' }, still: true };
  };
  return { boss: 'eclipse', frames: [step(1), step(2)] };
}

export const bossDemos: Readonly<Record<BossId, () => Demo>> = {
  crab: crabDemo, dragon: dragonDemo, lava: lavaDemo, frost: frostDemo, forest: forestDemo,
  thunder: thunderDemo, sand: sandDemo, silk: silkDemo, stone: stoneDemo, eclipse: eclipseDemo,
};
