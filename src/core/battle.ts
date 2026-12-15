import { type BattleData, elements, type ElementName, type Passive, type Ailment,
  type Upgrade, type Special, isSpecial } from '../data/balance';
import { clearAilments, markAilments, rollAilments, type Affliction } from './ailments';
import { offer, pick, special } from './upgrades';

type Actor = 'player' | 'dragon';
export type OrdinaryCard = { id: number; kind: '普通'; element: ElementName; ailment?: Ailment };
export type SpecialCard = { id: number; kind: '特殊'; element: Special; ailment?: never };
export type Card = OrdinaryCard | SpecialCard;
type Fighter<C extends Card = Card> = { hp: number; time: number; capacity: number; hand: C[] };
type Player = Fighter & {
  id: string; seat: number; shield: number; combo: number; passives: Passive[]; rerolls: number;
};
type Dragon = Fighter<OrdinaryCard> & { intent: number; phase: number };
export type BattleState = {
  battleId: string;
  term: number;
  version: number;
  rulesVersion: string;
  dataVersion: string;
  revives: number;
  ailments: boolean;
  pending: number[];
  offers: Upgrade[];
  outcome: 'ongoing' | 'victory' | 'defeat';
  player: Player;
  dragon: Dragon;
  rng: number;
  cardSerial: number;
  draws: ElementName[];
};

export type Opening = {
  battleId: string;
  seed: number;
  revives?: number;
  ailments?: boolean;
  draws?: ElementName[];
  player?: Partial<Omit<Player, 'hand'>> & { hand?: (ElementName | Special)[]; afflicted?: number[] };
  dragon?: Partial<Omit<Dragon, 'hand'>> & { hand?: ElementName[] };
};

export type BattleCommand = {
  battleId: string;
  term: number;
  version: number;
  playerId: string;
  seat: number;
  id: string;
  action: 'cast' | 'charge' | 'wait' | 'choose' | 'reroll';
  upgrade?: Upgrade;
  cards: number[];
};

export type DrawResult = {
  target: Actor;
  requested: number;
  received: number;
  overflow: number;
  blocked: number;
  damage: number;
  prevented?: number;
};

// 每個動作各有落點。固定牌序只存一次，用剩餘張數定位抽牌進度。
type Board = Pick<BattleState, 'version' | 'rng' | 'cardSerial' | 'revives' | 'pending' | 'offers' | 'outcome'> & {
  player: Player & { cards: number };
  dragon: Dragon & { cards: number };
  drawsLeft: number;
};

export type BattleEvent = {
  battleId: string;
  commandId: string;
  seq: number;
  board: Board;
  actor: Actor;
  name: string;
  paid: Card[];
  from: number;
  to: number;
  draw?: DrawResult;
  self?: DrawResult;
  shield?: number;
  passive?: number;
  forecast?: string;
  nextIntent?: string;
  shieldUsed?: number;
  cleared?: number[];
  cleansed?: number[];
  affliction?: Affliction;
  transition?: { crossed: number[]; phase: number; from: number; to: number; previous: string; forecast: string };
  offers?: Upgrade[];
  threshold?: number;
  gained?: SpecialCard;
  upgrade?: Upgrade;
  rerolls?: number;
  death?: '自抽' | '白龍攻擊';
  revived?: { remaining: number; cards: Card[]; hp: number };
  outcome?: 'victory' | 'defeat';
  next: Actor | 'end' | 'choice';
};

export function turn(s: BattleState): BattleEvent['next'] {
  if (s.player.hp <= 0 || s.dragon.hp <= 0) return 'end';
  if (s.pending.length) return 'choice';
  return s.player.time <= s.dragon.time ? 'player' : 'dragon';
}

// 32 位元狀態隨戰況保存，只有實際抽牌或選招才取用。
function random(s: BattleState) {
  s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}

function card(s: BattleState, element?: ElementName): OrdinaryCard {
  return {
    id: ++s.cardSerial, kind: '普通',
    element: element ?? s.draws.shift() ?? elements[Math.floor(random(s) * elements.length)],
  };
}

export const rulesVersion = 'm0-3';

export function openBattle(options: Opening, balance: BattleData): BattleState {
  const { hand: playerHand, afflicted = [], ...player } = options.player ?? {};
  const { hand: dragonHand, ...dragon } = options.dragon ?? {};
  const phase = balance.thresholds.filter(t => (dragon.hp ?? balance.dragon.hp) <= t).length;
  const capacity = balance.capacity + (player.passives?.includes('鋼鐵意志') ? balance.passives.鋼鐵意志.capacity : 0);
  const s: BattleState = {
    battleId: options.battleId, version: 0, term: 1,
    rulesVersion, dataVersion: balance.version,
    revives: options.revives ?? balance.revives, outcome: 'ongoing',
    ailments: options.ailments ?? balance.ailments,
    pending: [], offers: [],
    player: { ...balance.player, id: 'solo', seat: 1, capacity, combo: 0, rerolls: balance.rerolls,
      ...player, passives: [...(player.passives ?? [])], hand: [] },
    dragon: { ...balance.dragon, capacity: balance.capacity, intent: 0, phase, ...dragon, hand: [] },
    rng: options.seed >>> 0, cardSerial: 0, draws: [...(options.draws ?? [])],
  };
  if (!balance.combo[s.player.combo] || !balance.intent[s.dragon.intent] || balance.charge.time <= 0 ||
      balance.intent.some(m => m.time <= 0 || !(m.weights[s.dragon.phase] >= 0)) ||
      balance.intent.reduce((n, m) => n + m.weights[s.dragon.phase], 0) !== 100) {
    throw new Error('招式、階段或權重不符');
  }
  const deal = (hand?: ElementName[]) => Array.from(
    { length: hand?.length ?? balance.startingCards }, (_, i) => card(s, hand?.[i]),
  );
  s.player.hand = playerHand?.map(name => isSpecial(name) ? special(s, name) : card(s, name)) ?? deal();
  for (const i of afflicted) {
    const c = s.player.hand[i];
    if (!c || c.kind !== '普通') throw Error('起手異常牌位置錯誤');
    c.ailment = balance.conditions[c.element];
  }
  s.dragon.hand = deal(dragonHand);
  return s;
}

export function payable(s: BattleState, ids: readonly number[]) {
  if (s.player.hand.some(c => c.element === '淨化' && ids.includes(c.id))) return s.player.hand;
  return s.player.hand.filter(c => c.ailment !== '暈眩');
}

export function normalEffect(s: BattleState, element: ElementName, balance: BattleData) {
  const effect = { ...balance.elements[element] };
  if (element === '火' && s.player.passives.includes('烈火之心')) {
    effect.time = balance.passives.烈火之心.fireTime;
  }
  return effect;
}

export function preview(s: BattleState, ids: readonly number[], balance: BattleData) {
  const move = balance.combo[s.player.combo];
  let attack: number = move.attack;
  let time: number = move.time;
  let shield = 0, self = 0;
  const paid = payable(s, ids).filter(c => ids.includes(c.id));
  const cleanse = paid.some(c => c.element === '淨化');
  const cursed = !cleanse && paid.some(c => c.ailment === '詛咒');
  const noOverflow = !cleanse && paid.some(c => c.ailment === '麻痺');
  if (s.player.combo === balance.combo.length - 1 && s.player.passives.includes('極速思維')) {
    time -= balance.passives.極速思維.faster;
  }
  for (const c of paid) {
    if (c.kind === '特殊') {
      const effect = balance.specials[c.element];
      attack += effect.attack;
      time += effect.time;
      shield += effect.shield;
      continue;
    }
    if (!cursed) {
      const effect = normalEffect(s, c.element, balance);
      attack += effect.attack;
      time += effect.time;
      shield += effect.shield;
      self += effect.self;
    }
    if (cleanse) continue;
    if (c.ailment === '灼燒') self += balance.burnDraw;
    if (c.ailment === '凍結') time += balance.freezeTime;
    if (c.ailment === '麻痺') attack -= balance.paralysisPenalty;
    if (c.ailment && s.player.passives.includes('禍福相依')) attack += balance.passives.禍福相依.attack;
  }
  const ready = ids.length === move.cost && paid.length === move.cost && turn(s) === 'player';
  return { name: move.name, cost: move.cost, ready, shield, self,
    ...(cleanse && { cleanse }), ...(noOverflow && { noOverflow }),
    attack: Math.max(balance.minimumAttack, attack), time: Math.max(balance.minimumTime, time) };
}

function draw(s: BattleState, target: Actor, requested: number, shield = 0, noOverflow = false): DrawResult {
  const fighter = s[target];
  const received = Math.min(requested, Math.max(0, fighter.capacity - fighter.hand.length));
  for (let i = 0; i < received; i++) fighter.hand.push(card(s));
  const overflow = noOverflow ? 0 : requested - received;
  const blocked = Math.min(overflow, shield);
  const damage = Math.min(fighter.hp, overflow - blocked);
  fighter.hp -= damage;
  return { target, requested, received, overflow, blocked, damage,
    ...(noOverflow && { prevented: requested - received }) };
}

export const canCharge = (s: BattleState, balance: BattleData) =>
  turn(s) === 'player' && s.player.capacity - s.player.hand.length >= balance.charge.draw;

type Action = Omit<BattleEvent, 'battleId' | 'commandId' | 'seq' | 'next' | 'board'>;

function settle(s: BattleState, action: Action, balance: BattleData): Action {
  if (s.dragon.hp === 0) {
    s.outcome = action.outcome = 'victory';
  } else if (s.player.hp === 0) {
    action.death = action.self ? '自抽' : '白龍攻擊';
    if (s.revives > 0) {
      s.revives--;
      s.player.hp = balance.player.hp;
      const cards = Array.from({ length: balance.startingCards }, () => card(s));
      s.player.hand = [...s.player.hand.filter(c => c.kind === '特殊'), ...cards];
      action.revived = { remaining: s.revives, hp: s.player.hp, cards: structuredClone(cards) };
    } else {
      s.outcome = action.outcome = 'defeat';
    }
  }
  return action;
}

function act(s: BattleState, cmd: BattleCommand, balance: BattleData): Action | string {
  const { player, dragon } = s;
  if (cmd.action !== 'choose' && cmd.upgrade !== undefined) return '不適用的強化選項';
  if (turn(s) === 'choice') return pick(s, cmd, balance, () => random(s));
  if (turn(s) !== 'player') return '目前無法行動';
  const from = player.time;
  if (cmd.action !== 'cast' && cmd.cards.length) return '此行動不支付手牌';
  if (cmd.action === 'charge') {
    if (!canCharge(s, balance)) return '凝氣需要足夠空位';
    player.time += balance.charge.time;
    return { actor: 'player', name: '凝氣', paid: [], from, to: player.time,
      draw: draw(s, 'player', balance.charge.draw) };
  }
  if (cmd.action === 'wait') {
    player.time = dragon.time + balance.waitOffset;
    return { actor: 'player', name: '等待', paid: [], from, to: player.time };
  }
  if (cmd.action !== 'cast') return '目前不能選擇強化';
  const move = preview(s, cmd.cards, balance);
  if (!move.ready) return '付款不符';
  const paid = cmd.cards.map(id => player.hand.find(c => c.id === id)!);
  player.hand = player.hand.filter(c => !cmd.cards.includes(c.id));
  const cleansed = move.cleanse ? clearAilments([...paid, ...player.hand]).sort((a,b) => a-b) : undefined;
  const self = move.self ? draw(s, 'player', move.self) : undefined;
  if (!player.hp) return { actor: 'player', name: move.name, paid, from, to: from, self, cleansed };
  const hit = draw(s, 'dragon', move.attack, 0, move.noOverflow);
  const passive = player.combo === balance.combo.length - 1 ? balance.heavyShield : 0;
  player.shield += move.shield + passive;
  player.time += move.time;
  player.combo = (player.combo + 1) % balance.combo.length;
  const transition = hit.damage && dragon.hp > 0 ? changePhase(s, balance) : undefined;
  return { actor: 'player', name: move.name, paid, from, to: player.time, transition,
    draw: hit, self, cleansed, shield: move.shield, passive };
}

function chooseIntent(s: BattleState, balance: BattleData) {
  if (balance.rotation === 'cycle') return (s.dragon.intent + 1) % balance.intent.length;
  const roll = random(s) * 100;
  let total = 0;
  return balance.intent.findIndex(candidate => {
    total += candidate.weights[s.dragon.phase];
    return roll < total;
  });
}

function changePhase(s: BattleState, balance: BattleData): BattleEvent['transition'] {
  const { dragon } = s;
  const crossed = balance.thresholds.slice(dragon.phase).filter(t => dragon.hp <= t);
  if (!crossed.length) return;
  const from = dragon.time;
  const previous = balance.intent[dragon.intent].name;
  dragon.phase += crossed.length;
  dragon.time += crossed.length * balance.phaseDelay;
  dragon.intent = chooseIntent(s, balance);
  s.pending = [...crossed];
  s.offers = offer(s, balance, () => random(s));
  return { crossed, phase: dragon.phase, from, to: dragon.time, previous,
    forecast: balance.intent[dragon.intent].name };
}

function respond(s: BattleState, balance: BattleData): Action {
  const { dragon, player } = s;
  const move = balance.intent[dragon.intent];
  const from = dragon.time;
  const forecast = move.name;
  const cleared = clearAilments(player.hand, true);
  if (dragon.hand.length < move.cost) {
    const count = Math.min(balance.charge.draw, Math.max(0, dragon.capacity - dragon.hand.length));
    dragon.time += balance.charge.time;
    return { actor: 'dragon', name: '凝氣', forecast, nextIntent: forecast, cleared,
      paid: [], from, to: dragon.time, draw: draw(s, 'dragon', count) };
  }

  const paid = dragon.hand.splice(0, move.cost);
  dragon.time += move.time;
  const shieldUsed = player.shield;
  const affliction = s.ailments ? rollAilments(player.hand, paid, balance, () => random(s)) : undefined;
  const hit = draw(s, 'player', move.attack + (affliction?.bonus ?? 0), shieldUsed);
  player.shield = 0;
  if (affliction) markAilments(player.hand, affliction);

  const action = settle(s, { actor: 'dragon', name: move.name, paid, from, to: dragon.time,
    forecast, shieldUsed, draw: hit, cleared, affliction }, balance);
  if (turn(s) !== 'end') {
    dragon.intent = chooseIntent(s, balance);
    action.nextIntent = balance.intent[dragon.intent].name;
  }
  return action;
}

// 每道指令只結算一次，連動共享指令編號，每個行動各有一筆戰報。
export function resolve(before: BattleState, cmd: BattleCommand, firstSeq: number, balance: BattleData) {
  const s = structuredClone(before);
  const events: BattleEvent[] = [];
  function record(action: Action) {
    const { player, dragon, rng, version, cardSerial, revives, pending, offers, outcome } = s;
    events.push({ ...action, battleId: s.battleId, commandId: cmd.id,
      ...(s.pending.length && { offers: [...s.offers], rerolls: s.player.rerolls }),
      board: structuredClone({
        player: { ...player, cards: player.hand.length }, dragon: { ...dragon, cards: dragon.hand.length },
        rng, version, cardSerial, revives, pending, offers, outcome, drawsLeft: s.draws.length,
      }),
      seq: firstSeq + events.length, next: turn(s) });
  }
  const result = act(s, cmd, balance);
  if (typeof result === 'string') return result;
  s.version++;
  record(settle(s, result, balance));
  while (turn(s) === 'dragon') record(respond(s, balance));
  return { state: s, events };
}
