import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, resumeBattle, type Battle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { AidBook } from '../../src/game/battle/aid';
import { standing } from '../../src/game/battle/facts';
import { defaultSetup } from '../../src/game/battle/request';
import { blastIn, blastOf } from '../../src/game/battle/show/bombs';
import { battleIds, battleOf } from '../../src/game/bosses/battle';
import { bomb as icon } from '../../src/game/bosses/lava/battle';
import { heroes, heroIds, type Hero } from '../../src/hunt/heroes';
import { lavaBattle } from '../../src/hunt/bosses/lava/battle';
import type { BossId } from '../../src/hunt/roster';

const { mechanic, strikes } = battleOf('lava'), { marks, tips } = mechanic!, blast = marks![icon]!.blast!;
const setup = (crew: number, seed: number): BattleSetup => ({ boss: 'lava', seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu: false })) });
/** 從首領剩這麼多血開始。 */
const wounded = (setup: BattleSetup, boss: number): Battle => {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = boss;
  return resumeBattle(seal(data)).battle!;
};
const pairsOf = (battle: Battle, seat: number) => {
  const { hand } = battle.state().rows[seat]!;
  return hand.flatMap((_, a) => hand.flatMap((_, b) => b > a && !battle.refusal({ kind: 'pair', seat, indices: [a, b] }) ? [[a, b] as const] : []));
};

describe('炸彈扣的血', () => {
  it('收招前寫的和真正爆開扣的相同：總共幾血、其中炸彈幾血都一樣；框內守住也照樣算', () => {
    let some = 0, guarded = 0;
    for (let n = 1; n <= 24; n++) {
      const crew = n % 4 + 1, at = setup(crew, n), battle = n % 3 ? wounded(at, 60 * crew) : createBattle(at);
      for (let turn = 0; turn < 2; turn++) for (let seat = 0; seat < crew; seat++) {
        // 盡量守住，但不拆炸彈
        const best = pairsOf(battle, seat).map(([a, b]) => ({ a, b, plan: battle.previewPair(seat, a, b)! })).sort((x, y) => x.plan.outside - y.plan.outside || y.plan.markLoss - x.plan.markLoss)[0];
        if (!best) continue;
        const { a, b, plan } = best;
        if (!battle.command({ kind: 'pair', seat, indices: [a, b] }).accepted) continue;
        battle.advance(20_000);
        const now = standing(at, battle.state(), seat);
        // 連動和隊友可能再改變手牌，只比自己這一排沒有再動過的
        if (battle.state().rows[seat]!.hand.length === plan.hand.length && battle.state().boss) expect([now.loss, now.markLoss, now.safe]).toEqual([plan.loss, plan.markLoss, plan.safe]);
      }
      if (!battle.state().boss || battle.state().phase !== 'play') continue;
      const told = battle.state().rows.map((_, seat) => standing(at, battle.state(), seat)), shown: ReturnType<Battle['command']>['show'][number][] = [];
      for (let i = 0; i < 12 && battle.state().phase === 'play'; i++) for (let seat = 0; seat < crew; seat++) for (const kind of ['finish', 'settle'] as const) if (!battle.refusal({ kind, seat })) { shown.push(...battle.command({ kind, seat }).show, ...battle.advance(20_000)); break; }
      const loss = shown.flatMap(entry => entry.type === 'settle' ? entry.steps : []).find(step => step.kind === 'loss');
      if (loss?.kind !== 'loss' || !battle.state().boss) continue;
      expect(loss.extra).toEqual(told.map(({ markLoss }) => markLoss));
      expect(loss.losses).toEqual(told.map(({ loss, markLoss }) => loss + markLoss));
      if (loss.extra.some(Boolean)) some++;
      if (told.some(({ safe, markLoss }) => safe && markLoss)) guarded++;
    }
    expect(some).toBeGreaterThan(5); expect(guarded).toBeGreaterThan(5);
  }, 30_000);
});

describe('援護斬的炸彈預覽', () => {
  it('斬完還剩幾顆炸彈、會扣幾血，和真的斬下去一樣', () => {
    let some = 0;
    for (let n = 1; n <= 90; n++) {
      const at: BattleSetup = { ...defaultSetup, boss: 'lava', seed: n, freeControl: true }, waiting = () => { const battle = createBattle(at); battle.advance(15_000); return battle; }, battle = waiting();
      const seat = [1, 2, 3].find(seat => battle.refusal({ kind: 'aim', seat }) === null);
      if (seat === undefined) continue;
      const book = new AidBook({ battle, version: 0 }, at);
      for (let index = 0; index < battle.state().rows[seat]!.hand.length; index += 2) {
        const plan = book.read(seat, index), after = waiting(), { accepted } = after.command({ kind: 'aid', seat, indices: [index] });
        expect(!!plan).toBe(accepted);
        if (!plan || !after.state().boss || after.state().phase !== 'play') continue;
        const now = standing(at, after.state(), seat);
        expect([plan.loss, plan.markLoss]).toEqual([now.loss, now.markLoss]);
        if (plan.markLoss) some++;
      }
    }
    expect(some).toBeGreaterThan(5);
  }, 30_000);
});

describe('炎蜥的炸彈', () => {
  it('規則放的圖示有自己的圖；標記左右不會碰到隔壁的牌', () => {
    const row = [{ id: 1, color: 0 }] as { id: number; color: number; mark?: { icon: string } }[];
    lavaBattle.setup!({ form: 0, rows: [row] } as never, () => 0);
    expect(row[0]!.mark!.icon).toBe(icon);
    const { image, box: [left, , wide], wilt } = marks![icon]!;
    for (const name of [image, blast.icon, blast.spent]) expect(assets.has(name), name).toBe(true);
    expect(wilt).toBeUndefined();
    expect(left).toBeGreaterThanOrEqual(-14); expect(left + wide).toBeLessThanOrEqual(114);
  });
  it('只有炎蜥的標記會爆開，其他首領照舊', () => {
    expect(blastIn('lava')).toBe(blast); expect(blastOf('lava', icon)).toBe(blast);
    for (const id of battleIds().filter(id => id !== 'lava')) expect(blastIn(id as BossId), id).toBeUndefined();
  });
  const state = (form: number, hand: object[]) => ({ phase: 'play', attack: { form }, rows: [{ pairs: 2, hand }] }) as unknown as BattleState;
  it('看到炸彈、看到熔牌時各提醒一次；四個人各有說法，一句 16 字內', () => {
    const [bombTip, magma] = ['bomb', 'magma-card'].map(id => tips!.find(tip => tip.id === id)!);
    expect(bombTip!.when(state(0, [{ color: 1, mark: { icon } }]), 0)).toBe(true); expect(bombTip!.when(state(0, [{ color: 1 }]), 0)).toBe(false);
    expect(magma!.when(state(3, [{ color: 4 }]), 0)).toBe(true); expect(magma!.when(state(3, [{ color: 1 }]), 0)).toBe(false); expect(magma!.when(state(2, [{ color: 4 }]), 0)).toBe(false);
    for (const { say } of tips!) for (const hero of Object.keys(heroes) as Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length, say[hero]).toBeLessThanOrEqual(16); }
  });
  it('四招都有自己的動作', () => expect(Object.values(strikes).map(({ action }) => action)).toEqual(['cinder', 'breath', 'erupt', 'inferno']));
});
