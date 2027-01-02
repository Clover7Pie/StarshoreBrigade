import type { Group } from 'three';
import { Effects } from '../../stage/effects/effects';
import type { ResourceScope } from '../../stage/resources';
import type { Stage } from '../../stage/stage';
import type { BattleSetup, BattleState, Entry, Step } from '../../core';
import { loadSword, swordIds } from '../../puppet/load';
import type { SwordArt } from '../../puppet/types';
import { bosses, elements, heroes } from '../facts';
import type { BattleSession, Cue, Move } from '../session';
import { Blood } from './blood';
import { blowsOf, crownOf, forceOf, tierOf } from './choreo';
import { type Contact, Fighter } from './fighter';
import { wornBy } from '../../portrait/worn';
import { loadBody } from './flat';
import { battleOf, type Gather, skyAfter } from '../../bosses/battle';
import { type Foe, loadFoe } from './foe';
import { Steady } from './gather';
import { Ice } from './ice';
import { Moonfall } from './moonfall';
import { burst, crownHold, forces, heats, ribbonsFor, streak } from './impact';
import { Drama } from './drama';
import { ascend, finish, gemOf, type News, opening, type Troupe } from './scenes';
import { blastIn, blastOf } from './bombs';
import { casingIn, casingOf } from './casing';
import { Seeds } from './seeds';
import { Special } from './special';
import { foeSpot, perches, stations } from './spots';
import { Titles } from './titles';
import { forecastOf } from './weather';
import { Words } from './words';

/** 場上的演員和特效。只看演出清單和規則時間，不改戰況。 */
export interface Actors {
  readonly el: HTMLElement;
  /** 要蓋在手牌上面的東西：從牌上飛出去的種子。 */
  readonly over: HTMLElement;
  /** 畫面尺寸變了，重算站位。ground 是角色腳底在畫面的多高，0～1。 */
  place(ground: number): void;
  /** me 是玩家正在操作的席位，隨時會換。每次介面更新都會呼叫。 */
  render(state: BattleState, me: number): void;
  /** 和戰況變化同一刻收到。畫面要等同一格的 `step` 才動。 */
  cue(cue: Cue): void;
  /** 每格呼叫一次，在推進規則時間之後、畫圖之前。ms 是過了幾毫秒，還沒乘倍速。 */
  step(ms: number): void;
  /** 玩家不想等：跳過大招特寫、登場、換階、最後一擊，或首領的蓄力。 */
  hurry(): void;
  /** 大招特寫正蓋住整個戰場。 */
  readonly starring: boolean;
  /** 正在演登場、換階或最後一擊，介面要先收起來。 */
  readonly bare: boolean;
  /** 登場還沒演完，牌還不能發。 */
  readonly opening: boolean;
  /** 首領正要換階或正在換階，先不要給「下一波」。 */
  readonly changing: boolean;
  /** 首領已經倒下，不會再有戰鬥了。 */
  readonly won: boolean;
  /** 別的演出要在場上擺東西時用。 */
  readonly words: Pick<Words, 'board' | 'unboard' | 'reserve'>;
  /** 這一招的連數另外有地方寫，場上只寫傷害。 */
  counted: (entry: Move) => boolean;
  /** 要蓋上結算了，場上的大字讓開。 */
  yield(): void;
  /** 場地中央的大字。 */
  shout(text: string, tone: 'good' | 'bad' | 'boss'): void;
  /** 連線：戰況整個換過，正在演的全部略過，照現在的戰況站好。 */
  sync(): void;
  dispose(): void;
}

type Settle = Extract<Entry, { type: 'settle' }>;
/** 首領蓄力時，規則時間停住的理由。 */
const striking = 'strike';
/** 首領倒地時全隊衝上去：起跑到砍中多久、砍中後停多久才輪到首領出招，毫秒。兩段加起來不到一秒。 */
const charging = 460, resting = 380;
/** 首領被打下來的那一刻，別人的字和刀光讓開多久，毫秒。剛好看得到牠摔在地上。 */
const parting = 680;
/** 首領被一刀打中的反應多久，毫秒。照連數分級，越重越久；隊友打的都算輕的。 */
const flinches = [520, 560, 700, 740, 900, 900, 940, 980] as const;
/** 玩家那位至少要往前衝幾公尺。 */
const leap = 1.35;
/** 最後一刀之後站多久才退回去，毫秒，照連數分級。 */
const rests = [200, 210, 270, 270, 380, 390, 400, 420] as const;
/** 沒有指定的時候拿哪把劍，和核心的規定相同。 */
const plain = 'basic';
const tints = ['#c4321a', '#1c6fc0', '#a87400', '#6a2fc0'] as const;
/** 首領的攻擊落下後多久才換階，毫秒。先讓玩家看清楚扣了多少。 */
const breath = 720;
/** 換階和最後一擊剛開始多久以內不收跳過，毫秒。玩家可能正在點牌，不是要跳過。 */
const deaf = { opening: 0, evolve: 260, finish: 520 } as const;
/** 會打到首領的步驟。 */
const blowing = new Set<Step['kind']>(['hit', 'pursuit', 'flames', 'counter', 'team-hit']);
const accents = ['#ff8a3c', '#8fe4ff', '#ffe14a', '#c77bff'] as const;

/** costumes 是每一席穿哪一套，沒給就照這台裝置的存檔；nameOf 是場上的字怎麼稱呼這一席。 */
export async function loadCast({ stage, scope, layer, setup, session, me, news, costumes = setup.seats.map(({ hero }) => wornBy(hero)), nameOf = seat => heroes[setup.seats[seat]!.hero].name }: { readonly costumes?: readonly string[]; readonly nameOf?: (seat: number) => string; readonly stage: Stage; readonly scope: ResourceScope; readonly layer: Group; readonly setup: BattleSetup; readonly session: BattleSession; readonly me: number; readonly news: News }): Promise<Cast> {
  const crew = setup.seats.length, homes = stations(crew, me), spots = perches(crew, me), effects = new Effects(stage, layer);
  // 大招特寫和首領、隊員同時載入。特寫的素材與預熱工作由同一份 scope 收尾。
  const special = new Special(stage, scope, layer, setup, session, costumes);
  const priming = special.prepare(me);
  const [enter, ...people] = await Promise.all([loadFoe(scope, stage, setup.boss), ...setup.seats.map(async ({ hero, weapon: wanted }, seat) => {
    const weapon = wanted && swordIds().includes(wanted) ? wanted : plain;
    const [body, { art }] = await Promise.all([loadBody(scope, hero, weapon, costumes[seat]!), loadSword(scope, weapon)]);
    return { body, art };
  })]);
  // 全部載完才上場。之後不管是離開還是出錯，都由 scope 收。
  // 隊員載好後仍給特寫原有的四秒，太慢時繼續在背景補。
  await Promise.race([priming, new Promise(done => setTimeout(done, 4000))]);
  const foe = enter(), fighters = people.map(({ body, art }, seat) => new Fighter(stage, effects, body, art, homes[seat]!, spots[seat]!));
  // 冰晶護盾和反擊只有雪乃有，隊伍裡沒有她就不準備。
  const ices = setup.seats.map(({ hero }) => { if (hero !== 'yukino') return null; const ice = new Ice(stage, effects); layer.add(ice.root); return ice; });
  // 血月和血珠只有夜月有。
  const bloods = setup.seats.map(({ hero }) => { if (hero !== 'yozuki') return null; const blood = new Blood(stage, effects); layer.add(blood.root); return blood; });
  const cast = scope.own(new Cast(stage, effects, foe, fighters, ices, bloods, setup, session, special, me, news, nameOf));
  stage.warm();
  return cast;
}

export class Cast implements Actors {
  readonly el: HTMLElement;
  private readonly seeds: Seeds;
  get over() { return this.seeds.el; }
  readonly words: Words;
  /** 這一招的連數另外有地方寫（被蛛絲帶動的消牌列），場上只寫傷害。 */
  counted: (entry: Move) => boolean = () => false;
  private readonly crew: number;
  private readonly titles = new Titles();
  private readonly drama = new Drama();
  private readonly troupe: Troupe;
  /** 天上要打碎的月亮。沒有的首領是 null。 */
  private readonly moon: Moonfall | null;
  /** dying 是血已經歸零，但這一招還有幾刀沒打完：演到最後一刀才倒下。 */
  private readonly kit: ReturnType<typeof battleOf>;
  private boss: 'new' | 'up' | 'dying' | 'down' = 'new';
  private last: Step | null = null;
  /** 這一格發生、等姿勢到位再演的事。 */
  private readonly due: { readonly entry: Move | Settle; readonly step: Step }[] = [];
  /** 這一格每一席打中的位置。 */
  private readonly contacts = new Map<Step, Contact>();
  /** 每一席最後打中哪裡，追加傷害的數字放那裡。 */
  private readonly marks = new Map<number, Contact>();
  private strike: { readonly entry: Settle; readonly at: number; readonly long: number; /** 還沒輪到牠動時是負的。 */ past: number; begun: boolean } | null = null;
  /** 全隊衝上去打倒地的首領。from 是最早什麼時候能起跑，landed 是已經砍中了。 */
  private leap: { readonly entry: Settle; readonly at: number; readonly from: number; readonly doomed: boolean; past: number; begun: boolean; landed: boolean; rest: number } | null = null;
  /** 還要讓開多久，和讓開時先記著、等一下才寫的字。 */
  private aside = 0;
  private readonly held: (() => void)[] = [];
  /** 等著換到第幾階，再過幾毫秒開始演。 */
  private evolving: { readonly to: number; wait: number } | null = null;
  private form = -1;
  private broken = 0;
  /** 首領身上已經打掉的零件。 */
  private readonly bared = new Set<string>();
  /** 還在演重擊的反應，幾毫秒。 */
  private reeling = 0;
  private seed = 0;
  /** 揭開畫面之後，連續幾格是順的、一共等了幾毫秒。 */
  private readonly start = { quiet: 0, waited: 0 };
  private tick = 0;
  /** 隊友這一下會拆掉幾顆會爆的標記。命中時牌已經不在手上，所以起手時先記。 */
  private readonly snuffs = new WeakMap<Step, number>();
  /** 這一下會打破幾張封住的牌。出手前先數好，打中時牌已經不在手上了。 */
  private readonly thaws = new WeakMap<Step, number>();

  constructor(private readonly stage: Stage, readonly effects: Effects, readonly foe: Foe, readonly fighters: readonly Fighter[], readonly ices: readonly (Ice | null)[], readonly bloods: readonly (Blood | null)[], private readonly setup: BattleSetup, private readonly session: BattleSession, readonly special: Special, private me: number, news: News, private readonly nameOf: (seat: number) => string) {
    this.crew = fighters.length;
    this.words = new Words(stage);
    this.words.lead = () => this.fighters[this.me]!.head;
    this.el = this.words.el; this.el.append(this.titles.el);
    const { name, forms } = bosses[setup.boss];
    this.kit = battleOf(setup.boss); this.steady = new Steady(setup.boss); if (this.kit.mechanic?.gather) this.words.lower = fighters[me]!.home.across;
    this.seeds = new Seeds(this.kit.mechanic?.mend);
    this.troupe = { calmSky: () => skyAfter(setup.boss, !!news.ended?.()), closeups: this.kit.closeups, lament: this.kit.voice?.last?.at, clear: seconds => this.weather(seconds * 1000, true), gem: gemOf(this.kit.core), stage, effects, foe, fighters, titles: this.titles, name, forms, news, lead: () => this.fighters[this.me]! };
    const rule = this.kit.mechanic?.moon;
    this.moon = rule ? new Moonfall({ rule, boss: setup.boss, crew: setup.seats.map(({ hero }) => hero), stage, effects, words: this.words, foe, fighters, me: () => this.me, color: seat => this.tint(seat), aside: ms => { this.aside = Math.max(this.aside, ms); }, noise: (what, mine) => news.moon?.(what, mine) }) : null;
    if (this.moon) this.el.prepend(this.moon.el);
    // 第一波要從畫面外登場，揭開之前先躲好。
    if (this.fresh) foe.lurk();
  }

  place(ground: number) {
    this.words.fit(ground * this.el.clientHeight);
    this.foe.x = this.stage.across(foeSpot.across, foeSpot.z);
    // 首領站的地方，畫面從上到下是幾公尺；血條和「下一招」佔掉上面那一段；後面那個數字只扣血條。
    const { clientWidth: wide, clientHeight: high } = this.el, whole = (this.stage.across(1, foeSpot.z) - this.stage.across(0, foeSpot.z)) * high / wide;
    this.foe.fit((Math.min(.72, Math.max(.38, ground)) - .015 - Math.max(94 / high, .2)) * whole, (Math.min(.72, Math.max(.38, ground)) - .015 - 58 / high) * whole);
    const me = this.fighters[this.me]!, extra = Math.max(0, this.stage.across(me.home.across, me.home.z) + leap - this.foe.x - me.perch.x);
    for (const fighter of this.fighters) { fighter.foe = this.foe.x; fighter.extra = extra; if (!fighter.acting) fighter.settle(); }
  }
  render(_: BattleState, me: number) {
    if (me === this.me) return;
    this.me = me;
    this.wear();
    void this.special.prepare(me);
    const homes = stations(this.crew, me), spots = perches(this.crew, me);
    this.fighters.forEach((fighter, seat) => fighter.move(homes[seat]!, spots[seat]!));
  }
  shout(text: string, tone: 'good' | 'bad' | 'boss') { this.words.shout(text, tone); }
  /** 玩家自己的流沙移動了。depth 是剛打完的連數。 */
  flow(name: string, depth: number) { if (this.boss !== 'down') this.words.flow(name, depth); }

  cue(cue: Cue) {
    if (cue.kind === 'wave') this.open(cue.entry);
    else if (cue.kind === 'act') this.begin(cue.entry);
    else if (cue.kind === 'windup') {
      if (casingIn(this.setup.boss)) {
        const { hand } = this.session.shown.rows[cue.entry.seat]!, broken = cue.step.cards.filter(({ id }) => casingOf(this.setup.boss, hand.find(card => card.id === id)?.mark?.icon)).length;
        if (broken) this.thaws.set(cue.step, broken);
      }
      if (cue.entry.seat === this.me) return;
      const { hand } = this.session.shown.rows[cue.entry.seat]!, found = cue.step.cards.filter(({ id }) => blastOf(this.setup.boss, hand.find(card => card.id === id)?.mark?.icon)).length;
      if (found) this.snuffs.set(cue.step, found);
    }
    else if (cue.kind === 'step') { if (cue.step.kind === 'hit' && cue.entry.type === 'move' && cue.entry.seat === this.me) this.seeds.pick(cue.entry, cue.step.cards, this.el.parentElement); this.due.push(cue); if (cue.step.kind === 'evolve') this.evolving = { to: cue.step.to, wait: breath }; if (cue.step.kind === 'gather') this.settle(cue.entry as Settle); }
  }

  /** 開波、重試：倒下的人站起來，首領換成這一波的樣子。 */
  private open({ state }: Extract<Entry, { type: 'wave' }>) {
    const { form } = state.attack;
    this.words.clear(); this.seeds.clear();
    // 換階的演出還沒播完就開下一波：不佔住畫面，牠自己變。重試退回前一階就直接換回去。
    this.drama.skip();
    const { evolving } = this, fresh = this.boss === 'new';
    this.due.length = this.held.length = this.aside = 0; this.strike = this.leap = null; this.evolving = null; this.last = null; this.broken = 0; this.session.resume(striking); this.special.stop(); this.titles.leave(true);
    this.fighters.forEach((fighter, seat) => { fighter.finish(); if (state.rows[seat]!.health) fighter.rise(); });
    for (const ice of this.ices) ice?.clear();
    for (const blood of this.bloods) blood?.clear();
    if (evolving?.to === form && form > this.form) { this.foe.evolve(form); this.turn(form); }
    else if (form !== this.form) { this.form = form; this.foe.form(form); this.stage.phase(form, fresh ? 0 : 1.2); }
    this.boss = state.boss ? 'up' : 'down'; this.moon?.open(fresh);
    this.steady.reset(); this.wear(); this.weather(fresh ? 0 : 800);
    const title = bosses[this.setup.boss].moves[form]!.title, sky = forecastOf(this.setup.boss, state)?.now, call = () => this.words.shout(title, 'boss', sky);
    if (fresh && state.wave === 1 && state.boss) this.drama.run(opening(this.troupe, call));
    else { if (fresh) this.foe.rest(); call(); }
  }
  sync() {
    const { shown } = this.session, over = !shown.boss || shown.rows.some(row => !row.health), form = shown.phase === 'end' && !over ? shown.next.form : shown.attack.form, fresh = this.boss === 'new';
    this.words.clear(); this.seeds.clear(); this.drama.skip(); this.special.stop(); this.titles.leave(true);
    this.due.length = this.held.length = this.aside = 0; this.marks.clear(); this.strike = this.leap = null; this.evolving = null; this.last = null; this.broken = this.reeling = 0; this.session.resume(striking);
    for (const ice of this.ices) ice?.clear();
    this.fighters.forEach((fighter, seat) => { fighter.finish(); if (!shown.rows[seat]!.health) { if (!fighter.down) fighter.hurt(true); } else { fighter.rise(); fighter.settle(); } });
    if (form !== this.form || fresh) { this.form = form; this.foe.form(form); this.stage.phase(form, 0); }
    this.steady.reset(); this.wear(undefined, true); this.weather(0); this.moon?.sync(shown, shown.phase === 'end' && shown.roarLoss > 0);
    if (shown.boss) { this.boss = 'up'; this.foe.rest(); this.lose(); }
    else if (this.boss !== 'down') {
      // 沒看到最後一擊，直接擺成打完的樣子。
      this.boss = 'down';
      this.drama.run(finish(this.troupe, { contact: this.face(), sword: this.fighters[this.me]!.sword, points: shown.total, by: undefined }));
      this.drama.skip();
    }
  }
  private sky: 0 | 1 | undefined;
  /** 這一波的天象：戰場、首領身上的記號和聲音同一刻換。 */
  private weather(ms: number, quiet = false) {
    const moon = this.kit.mechanic?.sky?.(this.session.shown);
    if (moon === undefined || moon === this.sky) return;
    this.sky = moon; this.stage.eclipse(moon, ms / 1000); this.foe.sky(moon, ms);
    if (ms && !quiet) this.troupe.news.turned?.(moon);
  }
  /** 首領身上跟著戰況變的樣子。只給一席時只看那一席的零件：別人剛開始動手、還沒打中的不能先掉。 */
  private wear(only?: number, now = false) {
    const { mechanic } = this.kit, shown = this.steady.read(this.session.shown);
    if (!mechanic) return;
    // 同一刀湊滿又打倒：直接演打倒，不先摔下來。
    const read = mechanic.stance?.(shown) ?? 'idle', stance = !now && !shown.boss && this.stance === 'idle' ? 'idle' : read, fell = !now && stance !== 'idle' && this.stance === 'idle' && this.boss === 'up';
    this.stance = stance;
    this.foe.stance(stance, () => this.crash());
    if (fell) this.topple(only);
    const { plates } = mechanic;
    if (!plates) return;
    for (let seat = 0; seat < this.crew; seat++) if (only === undefined || seat === only) for (const id of plates.own(seat, this.me, this.crew)) { if (plates.off(shown, seat)) this.bared.add(id); else this.bared.delete(id); }
    this.foe.plates(this.bared, now);
  }
  /** 這一下會不會把首領打下來。 */
  private falls() {
    const { gather, stance } = this.kit.mechanic ?? {};
    return !!gather && this.stance === 'idle' && this.boss === 'up' && this.session.shown.boss > 0 && (stance?.(this.steady.read(this.session.shown)) ?? 'idle') !== 'idle';
  }
  /** 場上的刀光和字先讓開，看得清楚首領摔下來。戰況照常往下走，只是晚一點才寫。 */
  private part() { this.aside = parting; this.effects.clear(); this.words.sweep(); this.fighters.forEach((fighter, seat) => { fighter.bare(); fighter.dodge(this.foe.x - 3.3 - .75 * seat, parting + 60); }); }
  private say(run: () => void) { if (this.aside > 0) this.held.push(run); else run(); }
  /** 補寫剛才先記著的。 */
  private speak() { this.aside = 0; for (const run of this.held.splice(0)) run(); }
  /** 首領現在的站法。 */
  private stance = 'idle';
  private readonly steady: Steady;
  /** 全隊湊滿了：最後補上的人把首領打下來，喊出來、整個畫面頓一下。 */
  private topple(seat?: number) {
    const { gather } = this.kit.mechanic ?? {}, [x, y, z] = this.foe.where('core');
    if (!gather) return;
    const [light, main] = gather.light, mine = seat === this.me;
    this.effects.hush(.85, 360, this.stage.screen(x, y, z), main);
    this.stage.flash(mine ? .26 : .18, .12, light); this.stage.shake(mine ? 1 : .7, .3);
    this.effects.add({ shape: 'rays', at: [x, y, z], life: 200, size: 2.6, angle: .3, core: '#ffffff', tint: main });
    if (seat !== undefined) {
      // 最後一道光從補上的那個人身上衝過去。
      const [a, b, c] = this.fighters[seat]!.chest;
      for (let i = 0; i < 9; i++) { const life = 170 + 16 * i; this.effects.add({ shape: 'spark', at: [a, b + .1 * (i % 3 - 1), c + .1], life, wait: 9 * i, size: .08, long: 8, fly: [(x - a) * 1000 / life, (y - b) * 1000 / life], core: '#ffffff', tint: this.tint(seat) }); }
    }
    this.sparks([x, y, z], main, 0, mine ? 26 : 16);
    this.words.shout(gather.shout, 'good');
  }
  /** 首領摔在地上：地面震動、塵土往兩旁炸開。 */
  private crash() {
    if (this.boss !== 'up') return;
    const { x, z } = this.foe, main = this.kit.mechanic?.gather?.light[1] ?? '#ffffff';
    this.stage.shake(1.7, .55); this.stage.flash(.14, .1, '#ffffff');
    this.effects.under({ shape: 'ring', at: [x - .4, .06, z], life: 520, size: 6.2, flat: .2, angle: 1, core: '#ffffff', tint: main });
    for (let i = 0; i < 14; i++) { const s = (i * .618034 % 1) * 2 - 1; this.effects.add({ shape: 'puff', at: [x - .4 + s * 1.8, .2, z + .1], life: 620 + 40 * (i % 4), size: .36 + .06 * (i % 3), fly: [s * 5.2, 1 + .5 * (i % 3)], drag: 3.4, core: '#e6def4', tint: '#8c7fb0' }); }
  }
  /** 外觀、天色、聲音換到第幾階。同一階只換一次。 */
  private turn(to: number) { if (to === this.form) return; this.form = to; this.stage.phase(to, .8); this.moon?.rise(); this.troupe.news.evolved(to); }

  /** 一席開始行動：照每一連的命中時刻排好整串動作。 */
  private begin(entry: Move) {
    if (this.boss === 'down') return;
    const seat = this.actor(entry), fighter = this.fighters[seat]!, blows = blowsOf(entry), mine = seat === this.me;
    if (mine && entry.act === 'active') this.special.play(seat, entry.name);
    if (!blows.length) return;
    const from = [fighter.x, fighter.lift, fighter.z] as const, away = Math.abs(fighter.x - fighter.front) > .4;
    fighter.attack(entry.at, blows, {
      struck: (n, contact) => { this.contacts.set(entry.steps[blows[n]!.step]!, contact); if (n === blows.length - 1) fighter.retreat(rests[tierOf(blows[n]!.depth) - 1]!); },
      look: n => this.aside > 0 ? [] : ribbonsFor(tierOf(blows[n]!.depth), fighter.sword, mine),
    });
    if (away) streak(this.effects, fighter.sword, from, [fighter.front, fighter.perch.lift, fighter.perch.z], mine);
  }
  /** 誰真的動手。援護斬是幫忙的人衝上去。 */
  private actor(entry: Move) { return entry.act === 'aid' ? entry.by : entry.seat; }

  /** 收招結算：首領蓄力時規則時間先停住，蓄到剩下的時間剛好打中，再一起往前走。 */
  private settle(entry: Settle) {
    const { shown } = this.session, loss = entry.steps.find(step => step.kind === 'loss');
    const life = entry.steps.reduce((sum, { change }) => sum + (change.add.boss ?? 0), shown.boss);
    // 首領倒在地上時，合力攻擊是全隊衝上去打，打完才輪到牠出招。
    const joint = this.kit.mechanic?.gather && this.stance !== 'idle' ? entry.steps.find(step => step.kind === 'team-hit') : undefined;
    // 反擊和合力攻擊也要揮劍，剛好在扣血前打中。
    for (const step of entry.steps) {
      const seats = step.kind === 'counter' ? step.hits.map(({ seat }) => seat) : step.kind === 'team-hit' && !joint ? this.fighters.map((_, seat) => seat) : [];
      for (const seat of seats) this.fighters[seat]!.sweep(this.session.battle.time, step.at);
      // 冰柱從她腳邊竄過去，和揮劍在同一刻打中。
      if (step.kind === 'counter') for (const seat of seats) { const { chest: [x, , z] } = this.fighters[seat]!, [to, , depth] = this.foe.where('face'); this.ices[seat]?.aim(this.session.battle.time, step.at, [x + .9, 0, z], [to + .2, 0, depth + .3]); }
    }
    if (joint) { this.leap = { entry, at: joint.at, from: (entry.steps.find(step => step.kind === 'counter')?.at ?? -Infinity) + 90, doomed: !loss || life <= 0, past: 0, begun: false, landed: false, rest: 0 }; return; }
    if (loss && life > 0) this.brace(entry);
  }
  /** 首領準備出招。 */
  private brace(entry: Settle) {
    const loss = entry.steps.find(step => step.kind === 'loss')!, long = this.foe.reach(this.form);
    this.strike = { entry, at: loss.at, long, past: 0, begun: false };
    // 沒破月：天上那顆在牠打中之前先砸下來
    const roar = entry.steps.find(step => step.kind === 'roar');
    if (roar?.kind === 'roar') this.moon?.doom(loss.kind === 'loss' ? loss.losses.map(points => Math.min(roar.points, points)) : []);
    this.session.hold(striking);
    // 前面還有反擊、合力攻擊或咆哮時，先照常挨打，剩下的時間剛好夠才開始蓄力。
    if (loss.at - this.session.battle.time <= long) this.wind();
  }
  private wind() {
    this.strike!.begun = true;
    this.foe.steady();
    let loud = false;
    this.foe.strike(this.form, moment => { if (!loud && (moment === 'launch' || moment === 'hit')) { loud = true; this.troupe.news.noise('attack'); } });
  }
  get starring() { return this.special.playing; }
  /** 登場還沒開始之前就先收起來，揭開畫面時才不會閃一下介面。 */
  get bare() { return this.drama.bare || this.fresh; }
  private get fresh() { return this.boss === 'new' && this.session.shown.wave === 1 && this.session.shown.boss > 0; }
  get opening() { return this.drama.playing === 'opening'; }
  get changing() { return this.evolving !== null || this.drama.playing === 'evolve'; }
  get won() { return this.boss === 'down'; }
  yield() { this.titles.leave(true); }
  hurry() {
    if (this.starring) return this.special.skip();
    const { playing } = this.drama;
    if (playing) { if (this.drama.past >= deaf[playing]) this.drama.skip(); return; }
    if (this.leap?.begun) { if (this.leap.landed) this.leap.rest = 0; else this.leap.past = Infinity; return; }
    if (this.strike && this.session.holding(striking)) { const { long, at } = this.strike, to = Math.max(this.strike.past, long - (at - this.session.battle.time)); this.foe.advance(to - this.strike.past); this.strike.past = to; this.release(); }
  }
  /** 首領出手，規則時間繼續走；守得住的人舉劍。 */
  private release() {
    const { strike, session } = this;
    if (!strike) return;
    session.resume(striking);
    const loss = strike.entry.steps.find(step => step.kind === 'loss')!;
    if (loss.kind === 'loss') loss.losses.forEach((lost, seat) => { if (!lost) this.fighters[seat]!.guard(session.battle.time, strike.at); });
  }
  step(ms: number) {
    const { session } = this;
    // 特寫蓋住戰場時，場上的一切停在原地：同一刻就打中的那一刀，也等畫面回來才看得到。
    this.special.advance(session.holding('menu') ? 0 : ms * session.speed);
    if (this.starring) { this.moon?.step(0, 0); return; }
    // 玩家打開別的東西時規則時間停住，揮到一半的人、特效和首領一起停。
    const still = session.heldBy('cast', 'won', 'ask', striking) && (this.strike !== null || this.leap !== null || this.evolving !== null || this.drama.playing !== null || this.fighters.some(({ busy }) => busy)), free = still ? 0 : ms * session.speed, rule = this.charge(session.battle.time, free);
    if (this.aside > 0 && (this.aside -= free) <= 0) this.speak();
    if (this.evolving && !this.strike && (this.evolving.wait -= free) <= 0) { const { to } = this.evolving; this.evolving = null; this.words.clear(); this.drama.run(ascend(this.troupe, to, () => this.turn(to))); }
    // 慢動作只放慢場上的人和首領，規則時間照走。特效至少走三成，定格時斬痕才看得到長出來。
    const early = this.opening, slow = this.drama.advance(early && !this.settled(ms) ? 0 : free);
    this.effects.advance(this.drama.playing === 'finish' ? Math.max(slow, free * .3) : free);
    // 待機的隊友隔一格才動一次，輪流休息，省下的時間留給玩家和首領。
    this.tick++;
    this.fighters.forEach((fighter, seat) => { fighter.mate = seat !== this.me; fighter.update(rule, early ? free : slow, fighter.mate && this.tick > 1 && (this.tick + seat) % 2 === 1); });
    const { strike } = this;
    this.foe.advance(this.pace(session.battle.time, slow), free);
    if (strike) this.moon?.close(strike.long - strike.past);
    this.moon?.step(free, free / Math.max(1, ms));
    this.ices.forEach((ice, seat) => ice?.update(rule, slow, this.fighters[seat]!.post, this.fighters[seat]!.home.tall, this.fighters[seat]!.far));
    this.bloods.forEach((blood, seat) => { const { enraged, health } = session.shown.rows[seat]!, { chest, post, home, far } = this.fighters[seat]!; blood?.sync(enraged && health > 0 && this.boss !== 'down'); blood?.update(slow, chest, post, home.tall, far); });
    if (this.broken > 0) this.broken -= free;
    if (this.reeling > 0) this.reeling -= free;
    for (const { entry, step } of this.due.splice(0)) this.play(entry, step);
    this.contacts.clear();
    this.seeds.step(free);
    this.words.watch();
    const mine = this.fighters[this.me]!;
    this.words.point(mine.acting || mine.down || !session.shown.boss ? null : mine.head);
  }
  /** 剛揭開畫面的前幾格，瀏覽器常常還在忙。等畫面順了首領才落下來，重頭戲才不會掉格；最多等一秒半。 */
  private settled(ms: number) {
    const { start } = this;
    if (start.quiet >= 4 || start.waited > 1500) return true;
    start.quiet = ms < 45 ? start.quiet + 1 : 0; start.waited += ms;
    return false;
  }
  /** 首領這一格走多少。蓄力時照畫面時間，放開之後照規則時間，打中的那一格才會準。 */
  private pace(rule: number, free: number) {
    const { strike } = this;
    if (!strike) return free;
    const before = strike.past, left = strike.at - rule;
    if (this.session.holding(striking)) {
      strike.past = Math.min(strike.long - left, before + free);
      if (strike.past >= strike.long - left) this.release();
    } else strike.past = strike.long - left;
    if (!strike.begun) { if (strike.past < 0) return free; this.wind(); }
    if (rule >= strike.at) this.strike = null;
    return Math.max(0, strike.past) - Math.max(0, before);
  }

  /** 一步生效。姿勢已經到位，這裡放特效、數字和首領的反應。 */
  private play(entry: Move | Settle, step: Step) {
    if (this.boss === 'down') return;
    const seat = entry.type === 'move' ? this.actor(entry) : -1, contact = this.contacts.get(step) ?? this.marks.get(seat) ?? this.face();
    if (blowing.has(step.kind) && this.falls()) this.part();
    // 先空出頭像的位置，這一下的數字才寫得對地方。
    if ((step.kind === 'hit' || step.kind === 'pursuit') && step.moon && entry.type === 'move' && this.session.shown.boss) this.moon?.hit(step.moon, entry.seat);
    if (step.kind === 'hit') { this.hit(seat, forceOf(step.depth), step.blow.points, contact, entry.type === 'move' && entry.act === 'aid', step.scattered, step.depth && !(entry.type === 'move' && this.counted(entry)) ? step.depth + ' 連' : null, step === entry.steps[crownOf(entry)]); if (step.depth && seat === this.me) this.say(() => this.words.combo(step.depth)); }
    // 追擊接在五連以上後面時，鏡頭和顏色留在同一級，不會突然變小。
    if (step.kind === 'pursuit') { const crown = entry.steps[crownOf(entry)]; this.hit(seat, crown?.kind === 'hit' ? crown.depth : 4, step.blow.points, contact, false, 0, '追擊'); if (seat === this.me) this.say(() => this.words.extra('追擊！')); }
    if (blowing.has(step.kind)) this.wear(entry.type === 'move' ? entry.seat : undefined);
    if (step.kind === 'flames') { this.say(() => this.flames(seat)); this.hit(seat, 4, step.blow.points, contact, false, 0); }
    if (step.kind === 'bonus') { const at = [contact.x + .5, contact.y + .5, contact.z] as const; this.say(() => { if (seat === this.me) this.words.damage(step.blow.points, at, 2, true); else this.words.plus(seat, step.blow.points, at, this.tint(seat)); }); this.foe.jolt(.06, 0, .3); }
    if ('blow' in step && entry.type === 'move') this.bleed(entry.seat, step, contact, entry.act === 'aid');
    if (step.kind === 'boss-heal') this.mend(step.points, entry);
    if (step.kind === 'shield' && this.ices[seat]) { const { post, home } = this.fighters[seat]!; this.fighters[seat]!.pose('guard'); this.ices[seat]!.raise(post, home.tall, step.to - step.from); }
    else if (step.kind === 'shield' || step.kind === 'ward') { this.fighters[seat]!.pose('guard'); this.aura(this.fighters[seat]!.chest, '#dffaff', step.kind === 'ward' ? '#1fb59a' : '#38a8f0', 1.2); }
    if (step.kind === 'rage' && this.bloods[seat]) { const fighter = this.fighters[seat]!; fighter.pose('guard'); this.bloods[seat]!.pay(fighter.chest, fighter.post, fighter.home.tall, step.cost); this.words.loss(step.cost, fighter.head); }
    else if (step.kind === 'rage') { this.fighters[seat]!.pose('hurt'); this.aura(this.fighters[seat]!.chest, '#ffd0e4', '#8a1fd0', 1.3); this.words.loss(step.cost, this.fighters[seat]!.head); }
    if (step.kind === 'counter') for (const { seat, blow } of step.hits) this.volley(seat, blow.points);
    if (step.kind === 'team-hit') this.together(step.points);
    if (step.kind === 'roar') { this.stage.shake(1.2, .7); this.effects.add({ shape: 'ring', at: this.foe.where('face'), life: 600, size: 6, core: '#ffffff', tint: '#ff5f6d' }); }
    if (step.kind === 'loss') this.landed(step.losses, step.extra);
    const thawed = this.thaws.get(step), casing = thawed && casingIn(this.setup.boss);
    if (casing && entry.type === 'move') {
      if (entry.seat === this.me) this.words.thaw(casing, thawed, step.kind === 'hit' ? step.depth : 1);
      // 誰的牌就從誰身邊散開，援護斬也一樣。
      else for (let i = 0; i < Math.min(thawed, 3); i++) this.words.shatter(casing, i, this.fighters[entry.seat]!.chest);
    }
    const snuffed = this.snuffs.get(step), look = snuffed && blastIn(this.setup.boss);
    // 從她手邊往下掉，不飄到「下一招」的牌子上。
    if (look) for (let i = 0; i < snuffed; i++) { const [x, y, z] = this.fighters[seat]!.post; this.words.snuff(look, [x - .1 - i * .5, y + .15, z]); }
    if (this.session.shown.boss) return;
    // 血歸零了，但這一招後面還有幾刀：照樣打完，演在最後那一刀。
    if (this.boss === 'up') { this.boss = 'dying'; this.last = (entry.steps as readonly Step[]).slice(entry.steps.indexOf(step) + 1).filter(({ kind }) => blowing.has(kind)).at(-1) ?? step; }
    if (step === this.last) this.fall(step, seat, contact);
  }

  private hit(seat: number, depth: number, points: number, contact: Contact, aided: boolean, scattered: number, label: string | null = null, crown = false) {
    const tier = tierOf(depth), mine = seat === this.me || aided, { sword } = this.fighters[seat]!, { knock, hold, white } = forces[tier], k = mine ? 1 : .45, { element } = heroes[this.setup.seats[seat]!.hero];
    this.marks.set(seat, contact);
    const write = () => {
      const at = [contact.x + (mine ? 1.25 : .6), contact.y + .45, contact.z] as const;
      // 援護斬的傷害算玩家的大字，連數還是寫在動手的人旁邊。
      if (mine) { this.words.damage(points, at, tier); if (label && seat !== this.me) this.words.mate(seat, label, 0, at, this.tint(seat)); }
      else this.words.mate(seat, label, points, at, this.tint(seat));
    };
    // 首領正從空中摔下來：這一刀照樣算，刀光不畫，字等牠落地再寫。
    if (this.aside > 0) { this.say(write); this.foe.jolt(0, 0, white * k * .5); return; }
    burst(this.effects, this.stage, tier, sword, contact, { mine, crown, seed: this.seed = (this.seed + .381966) % 1, shell: this.kit.shell, accent: accents[element]! });
    // 五連以上連著打，只有收尾那一下整個壓暗、閃光，中間幾刀壓一半，人一直看得到。
    if (mine && crown) { this.effects.hush(1, 320 + (tier - 5) * 40, this.stage.screen(contact.x, contact.y, contact.z), tier === 5 ? '#ffffff' : heats[tier]!); this.stage.flash(.2, .08, sword.light[0]); }
    else if (mine && tier >= 5) this.effects.hush(.5 + (tier - 5) * .06, 200, this.stage.screen(contact.x, contact.y, contact.z), heats[tier]!);
    else if (mine && tier >= 3) this.effects.hush(.34 + (tier - 3) * .1, 170, this.stage.screen(contact.x, contact.y, contact.z), sword.light[0]);
    if (scattered) { this.broken = 1100; this.foe.shatter(); this.debris(); }
    // 每一下都重新反應一次。被震碎趴在地上時不打斷，只看得到殼被打得一縮；隊友的小刀不蓋掉玩家重擊的反應。
    // 首領正在出招時也不打斷，只有位移、抖動和閃白，不然那一下就揮不下來。
    else if (!this.strike?.begun && this.broken <= 0 && (mine || this.reeling <= 0)) { this.foe.flinch(flinches[mine ? tier - 1 : 0]!); this.reeling = mine && tier >= 3 ? 260 : 90; }
    this.foe.jolt(knock * k, !this.strike?.begun ? (hold + (crown ? crownHold : 0)) * k : 0, white * (mine ? 1 : .5));
    write();
  }
  /** 首領回血。有自己演出的：種子從牌上飛過去，鑽進身體才亮起來、寫補幾血。隊友打的從她身上飛出去。 */
  private mend(points: number, entry: Entry) {
    const seat = entry.type === 'move' ? entry.seat : -1;
    const { mend } = this.kit.mechanic ?? {}, core = () => this.foe.where('core');
    if (!mend) { this.words.heal(points, core()); this.aura(core(), '#7dffb0', '#1b9a5a', 1.6); return; }
    const spot = (at: readonly [number, number, number]) => { const [x, y] = this.stage.screen(...at); return [x * this.el.clientWidth, y * this.el.clientHeight] as const; };
    this.seeds.fly(entry, seat === this.me ? null : spot(this.fighters[seat]?.chest ?? core()), () => spot(core()), this.stage.calm, () => {
      if (this.boss === 'down') return;
      const [x, y, z] = core(), [light, main] = mend.light;
      this.words.mend(points, [x + .5, y - .5, z], mend.light); this.aura([x, y, z], light, main, 1.7); this.foe.bloom();
      if (this.stage.calm) return;
      for (let i = 0; i < 14; i++) { const s = (i * .618034 % 1) * 2 - 1; this.effects.add({ shape: 'shard', at: [x + s * 1.9, y + .3 + .7 * Math.abs(Math.cos(i * 1.9)), z + .1], life: 760 + 220 * Math.abs(s), wait: 26 * (i % 5), size: .11 + .04 * (i % 3), fly: [s * 1.6, 2.6 + 1.2 * Math.abs(Math.sin(i * 3.3))], fall: 5, drag: 1.4, angle: i, spin: 5 * s, core: mend.bits[0], tint: mend.bits[1] }); }
    });
  }
  private tint(seat: number) { return tints[heroes[this.setup.seats[seat]!.hero].element]!; }
  private face(): Contact { const [x, y, z] = this.foe.where('face'); return { x: x - .6, y, z, angle: -.5 }; }

  /** 首領的攻擊落下：守住的人架住，沒守住的人被打退。 */
  private landed(losses: readonly number[], extra: readonly number[]) {
    const { shown } = this.session, hurt = losses.some(Boolean);
    if (!shown.boss) return;
    this.stage.shake(hurt ? 1.05 : .6, .4);
    const blast = blastIn(this.setup.boss);
    losses.forEach((loss, seat) => {
      const fighter = this.fighters[seat]!, [x, y, z] = fighter.chest, at = [x + .45, y, z + .1] as const;
      this.ices[seat]?.crack(fighter.post, fighter.home.tall, !loss);
      // 留著的標記爆開：火光和沒守住的紅光分開，框內守住、只被炸傷的看得出是被炸的。
      const burnt = blast ? extra[seat] ?? 0 : 0, lunar = this.moon?.bruise(seat, loss) ?? 0;
      if (blast && burnt) {
        const [light, main, deep] = blast.light;
        this.effects.add({ shape: 'star', at, life: 300, size: 1.3, angle: seat + .3, core: main, tint: deep });
        this.effects.add({ shape: 'star', at, life: 230, size: .95, angle: seat, core: '#ffffff', tint: light });
        this.effects.add({ shape: 'ring', at, life: 360, size: 1.5, core: light, tint: main });
        for (const side of [-1, 1]) this.effects.add({ shape: 'puff', at: [x + .4 + side * .3, y + .3, z], life: 620, wait: 90, size: .42, fly: [side * .8, 1.6], drag: 3, core: '#6d5a78', tint: '#2a1f33' });
        this.sparks(at, main, Math.PI, 12);
      }
      if (blast && burnt === loss && loss) { fighter.hurt(!shown.rows[seat]!.health); this.words.loss(loss, fighter.head, { blast, burnt }); }
      else if (loss > lunar) {
        fighter.hurt(!shown.rows[seat]!.health);
        this.effects.add({ shape: 'star', at, life: 230, size: 1.05, angle: seat, core: '#7a0a24', tint: '#7a0a24' });
        this.effects.add({ shape: 'star', at, life: 210, size: .82, angle: seat + .1, core: '#ffffff', tint: '#ff4a55' });
        this.effects.add({ shape: 'cut', at, life: 240, size: .07, long: 17, angle: -.7, core: '#ffffff', tint: '#ff2d4a' });
        this.sparks(at, '#ff5a5a', Math.PI, 10);
        this.words.loss(loss, fighter.head, blast && burnt ? { blast, burnt } : lunar ? { moon: this.setup.boss, burnt: lunar } : undefined);
      } else if (lunar && !shown.rows[seat]!.health) fighter.hurt(true);
      else if (!fighter.down) {
        this.effects.add({ shape: 'ring', at, life: 340, size: 1.35, angle: seat, core: '#ffffff', tint: '#2fc7a0' });
        this.effects.add({ shape: 'star', at, life: 190, size: .72, angle: seat, core: '#ffffff', tint: fighter.sword.light[1] });
        this.sparks(at, fighter.sword.light[1], Math.PI * .75, 12);
        this.effects.under({ shape: 'puff', at: [x - .3, .15, z], life: 420, size: .34, fly: [-2.6, .6], drag: 5, core: '#fff6df', tint: '#dcbf94' });
        // 月亮扣的血還寫在頭上，盾牌就不寫
        if (!lunar) this.words.held(fighter.head);
      }
    });
    this.lose();
  }
  /** 有人倒下，這一波就輸了：寫清楚是誰，倒下的人頭上掛牌子。 */
  private lose() {
    const fallen = this.fighters.filter(({ down }) => down), names = fallen.map(fighter => this.nameOf(this.fighters.indexOf(fighter)));
    if (fallen.length) this.words.lost(`${names.length === this.crew && this.crew > 1 ? '全隊' : names.join('、')}倒下了`, fallen.map(({ home }) => [this.stage.across(home.across, home.z), .58 * home.tall, home.z] as const));
  }
  /** 首領倒下：誰打的都一樣，隊友、反擊、合力攻擊也演得完。 */
  private fall(step: Step, seat: number, contact: Contact) {
    for (const ice of this.ices) ice?.settle();
    for (const blood of this.bloods) blood?.settle();
    this.moon?.clear();
    this.boss = 'down'; this.strike = this.leap = null; this.aside = this.held.length = 0; this.evolving = null; this.session.resume(striking);
    const by = step.kind === 'counter' ? step.hits.at(-1)?.seat ?? -1 : seat, points = step.kind === 'team-hit' ? step.points : step.kind === 'counter' ? step.hits.reduce((sum, { blow }) => sum + blow.points, 0) : 'blow' in step ? step.blow.points : 0;
    this.words.last(); this.seeds.clear();
    this.drama.run(finish(this.troupe, { contact, sword: (this.fighters[by] ?? this.fighters[this.me]!).sword, points, by: this.fighters[by] }));
    // 定格的那一格就要看得到斬痕。
    this.effects.advance(34);
  }

  // ── 其他傷害來源 ──
  /** 雪乃的反擊：冰柱一路竄到首領腳下，在這一刻整叢冒出來。 */
  private volley(seat: number, points: number) {
    const [x, y, z] = this.foe.where('face'), contact: Contact = { x: x - .3, y: y + .2, z, angle: 1.2 };
    this.ices[seat]?.burst();
    for (let i = 0; i < 5; i++) this.effects.add({ shape: 'cut', at: [x - .7 + .38 * i, 1.3 + .25 * (i % 3), z + .2], life: 240 + 26 * i, wait: 12 * i, size: .06, long: 34, angle: 1.15 + .14 * i, core: '#ffffff', tint: '#35a9f2' });
    this.hit(seat, 3, points, contact, false, 0, '反擊');
  }
  /** 夜月的暗傷：狂暴時多兩道血月斬；吸到血時血珠飛回來，到了才寫補幾血。seat 是牌的主人，援護斬也算她的。 */
  private bleed(seat: number, { blow, change }: Extract<Step, { blow: unknown }>, { x, y, z, angle }: Contact, aided: boolean) {
    const blood = this.bloods[seat], { element } = heroes[this.setup.seats[seat]!.hero];
    if (!blood || !blow.damage[element]) return;
    if (this.session.shown.rows[seat]!.enraged) blood.slash(x, y, z, angle, 2, seat === this.me || aided);
    // 吸了一次就少一次機會。看累積量會漏：滿血時打出剛好整份的暗傷，累積量前後一樣。
    if (blow.healed || change.seats?.[seat]?.set?.chances !== undefined) blood.drink([x, y, z], blow.healed, () => this.words.heal(blow.healed, this.fighters[seat]!.head));
  }
  /** 全隊合力：每個人用自己劍的顏色劃一刀，交叉在首領身上。 */
  private together(points: number) {
    const { gather } = this.kit.mechanic ?? {};
    if (gather && this.stance !== 'idle') { this.pounce(points, gather); return; }
    const [x, y, z] = this.foe.where('face');
    this.fighters.forEach(({ sword, down }, seat) => { if (!down) this.effects.add({ shape: 'cut', at: [x, y + .1, z + .1], life: 420, wait: seat * 28, size: .13, long: 26, angle: .5 + seat * .72, core: '#ffffff', tint: sword.light[1] }); });
    this.effects.hush(.9, 320, this.stage.screen(x, y, z), '#ffffff');
    this.effects.add({ shape: 'rays', at: [x, y, z], life: 300, size: 3.6, angle: 0, core: '#ffffff', tint: '#ffd84a' });
    this.sparks([x, y, z], '#ffd84a', 0, 26);
    this.stage.shake(1.2, .5); this.foe.jolt(.6, 0, 1);
    this.words.damage(points, [x + .3, y + .5, z], 5);
  }
  /** 全隊衝上去了嗎：該出手的時候停住規則時間、大家起跑，剛好在那一步生效時砍中。傳回場上的人現在照規則的第幾毫秒動。 */
  private charge(rule: number, free: number) {
    const { leap, session } = this;
    if (!leap) return rule;
    if (leap.landed) {
      if ((leap.rest -= free) > 0) return rule;
      this.leap = null; session.resume(striking);
      if (!leap.doomed) this.brace(leap.entry);
      return rule;
    }
    const long = this.stage.calm ? 300 : charging, left = leap.at - rule;
    if (!leap.begun) {
      if (rule < leap.from) return rule;
      leap.begun = true; leap.past = Math.max(0, long - left); if (left < long) { leap.past = 0; session.hold(striking); }
      this.rally(leap.at - long + leap.past, leap.at);
    } else if (session.holding(striking)) leap.past = Math.min(long - left, leap.past + free);
    else leap.past = long - left;
    if (session.holding(striking) && leap.past >= long - left) session.resume(striking);
    return leap.at - long + leap.past;
  }
  /** 收掉場上的字和架式，喊一聲，站得住的人全部衝出去。隊友先到，玩家那一刀最後落下。簡化演出時不衝，站在原地一起揮。 */
  private rally(now: number, at: number) {
    this.words.clear(); this.words.shout(this.kit.mechanic!.gather!.finish, 'good');
    const able = this.fighters.filter(({ down }) => !down).sort((a, b) => Number(a === this.fighters[this.me]) - Number(b === this.fighters[this.me]));
    able.forEach((fighter, i) => {
      if (this.stage.calm) { fighter.sweep(now, at); return; }
      const mine = fighter === this.fighters[this.me], from = [fighter.x, fighter.lift, fighter.z] as const, { light } = fighter.sword;
      fighter.attack(now, [{ at: at - 42 * (able.length - 1 - i), depth: 5, crown: true }], {
        struck: (_, { x, y, z, angle }) => {
          this.effects.add({ shape: 'star', at: [x, y, z + .1], life: 240, size: mine ? 1.3 : 1, angle, core: '#ffffff', tint: light[1] });
          fighter.retreat(mine ? 340 : 280);
        },
        look: () => ribbonsFor(mine ? 7 : 5, fighter.sword, true),
      });
      streak(this.effects, fighter.sword, from, [fighter.front, fighter.perch.lift, fighter.perch.z], mine);
    });
  }
  /** 全隊那一刀一起落在倒地的首領身上：整個炸開、地面震動，數字寫在牠身上。比一般的一招重得多。 */
  private pounce(points: number, { joint, light: [light, main, deep] }: Gather) {
    const [x, y, z] = this.foe.where('core'), able = this.fighters.filter(({ down }) => !down);
    if (this.leap) { this.leap.landed = true; this.leap.rest = resting; this.session.hold(striking); }
    able.forEach(({ sword }, i) => this.effects.add({ shape: 'cut', at: [x, y + .1, z + .12], life: 420, wait: 14 * i, size: .2, long: 28, angle: .5 + i * .78, core: '#ffffff', tint: sword.light[1] }));
    this.effects.hush(1, 420, this.stage.screen(x, y, z), light);
    this.effects.add({ shape: 'rays', at: [x, y, z], life: 380, size: 5, angle: .2, core: '#ffffff', tint: main });
    this.effects.under({ shape: 'star', at: [x, y, z], life: 380, size: 3.6, angle: .4, core: light, tint: deep });
    this.effects.add({ shape: 'ring', at: [x, y, z + .1], life: 480, size: 5.4, core: '#ffffff', tint: main });
    for (let i = 0; i < 10; i++) { const s = (i * .618034 % 1) * 2 - 1; this.effects.under({ shape: 'puff', at: [x + s * 1.7, .2, z + .1], life: 520 + 40 * (i % 4), size: .4, fly: [s * 5, 1.2], drag: 3.4, core: '#e6def4', tint: '#8d7fb0' }); }
    this.sparks([x, y, z], main, 0, 34); this.sparks([x, y, z], '#ffd84a', 0, 20);
    this.stage.flash(.3, .14, light); this.stage.shake(1.9, .5);
    this.foe.shatter(); this.foe.jolt(1, 110, 1);
    this.words.joint(joint, points, [x, y, z]);
  }
  /** 焰華的爆炎斬：火柱從首領腳下竄起。 */
  private flames(seat: number) {
    const [x, , z] = this.foe.where('face');
    const tongue = (i: number, high: number, wide: number, core: string, tint: string, behind: boolean) => { const s = i / 4 - 1, k = .7 + .3 * Math.cos(i * 2.6); this.effects[behind ? 'under' : 'add']({ shape: 'wedge', at: [x + .5 + s * 1.7, high * k * .5, z + .1], life: 420 + 60 * (i % 3), wait: 22 * (i % 4) + (behind ? 0 : 30), size: wide * k, long: high * k / wide / k, angle: Math.PI / 2 - s * .22, fly: [s * .5, 1.6], core, tint }); };
    for (let i = 0; i < 9; i++) { tongue(i, 2.5, .62, '#ff5a1c', '#b01c10', true); tongue(i, 1.75, .4, '#fff3b8', '#ff8a1e', false); }
    for (let i = 0; i < 18; i++) { const s = (i * .618034 % 1) * 2 - 1; this.effects.add({ shape: 'spark', at: [x + .5 + s * 1.8, .4 + .5 * (i % 3), z + .15], life: 520 + 40 * (i % 5), wait: 18 * (i % 8), size: .05, long: 5, fly: [s * 1.2, 5 + 1.1 * (i % 4)], drag: 1.2, core: '#fff2b0', tint: i % 2 ? '#ff7a1c' : '#d42a12' }); }
    // 特寫裡已經有招式名稱，不再喊一次。
    if (seat !== this.me || !this.special.ready(seat)) this.words.shout(heroes[this.setup.seats[seat]!.hero].active + '！', 'good');
  }
  private aura([x, y, z]: readonly [number, number, number], core: string, tint: string, size: number) {
    this.effects.add({ shape: 'ring', at: [x, y, z + .1], life: 420, size: size * 1.25, core, tint });
    this.effects.under({ shape: 'star', at: [x, y, z], life: 300, size: size * 1.3, angle: .4, core, tint });
    for (let i = 0; i < 10; i++) this.effects.add({ shape: 'spark', at: [x + Math.cos(i * 2.4) * size * .6, y - size * .5 + (i % 4) * .2, z + .1], life: 420 + 40 * (i % 4), wait: 18 * i, size: .045, long: 6, fly: [0, 2.6 + .5 * (i % 3)], drag: 1.5, core, tint });
  }
  private sparks([x, y, z]: readonly [number, number, number], tint: string, way: number, n: number) {
    for (let i = 0; i < n; i++) { const s = (i * .618034 % 1) * 2 - 1, a = way + s * 1.1, fast = 4 + 5 * Math.abs(Math.sin(i * 7.7)); this.effects.add({ shape: 'spark', at: [x, y, z + .05], life: 260 + 160 * Math.abs(s), size: .05, long: 7, fly: [Math.cos(a) * fast, Math.sin(a) * fast + 1], fall: 8, drag: 3, core: '#ffffff', tint }); }
  }
  /** 牌陣被震碎：牌片從首領背上飛散。 */
  private debris() {
    const [x, y, z] = this.foe.where('core');
    for (let i = 0; i < 18; i++) { const s = (i * .618034 % 1) * 2 - 1; this.effects.add({ shape: 'shard', at: [x + s, y, z + .1], life: 800 + 200 * Math.abs(s), wait: 60, size: .16, fly: [s * 6, 5 + 3 * Math.abs(Math.sin(i * 3.3))], fall: 13, drag: .7, angle: i, spin: 10 * s, core: '#ffe9d8', tint: tints[i % 4]! }); }
  }

  dispose() {
    this.words.dispose();
    for (const { standee } of this.fighters) this.stage.dismiss(standee);
    this.foe.dispose();
  }
}
