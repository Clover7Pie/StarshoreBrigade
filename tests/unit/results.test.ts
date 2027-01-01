import { describe, expect, it } from 'vitest';
import { defaultSetup, requestBattle, requestedBattle } from '../../src/game/battle/request';
import { markPlayed } from '../../src/game/campaign/hunt';
import { newCampaign, restoreCampaign, type CampaignSave, type Trip } from '../../src/game/campaign/save';
import { createBattle, type BattleState, type HuntReport, type SeatState } from '../../src/game/core';
import { goAgain, storyOf, upNext, type Campaign } from '../../src/game/screens/results/flow';
import { bring } from '../../src/game/summon/bring';
import { adviceFor, cardBatch, nextEvent, settleHunt, type Defeat, type Victory } from '../../src/game/screens/results/data';

const setup = defaultSetup;
const base = createBattle(setup).state();
const trip = (id = 't1'): Trip => ({ id, boss: 'crab', paid: 0, won: false, skip: false });
const report = (change: Partial<HuntReport> = {}): HuntReport => ({
  event: 'progress', boss: 'crab', manual: '', paid: 3, won: true, peak: 5, wave: 6, flawless: false, opening: null, skip: false, dead: false, ...change,
});
const won = (save: CampaignSave, change: Partial<HuntReport> = {}, run = trip()) =>
  settleHunt(save, { trip: run, report: report(change), state: { ...base, boss: 0 }, setup });
/** 打過巨蟹幾次的存檔。 */
const veteran = (record: Partial<CampaignSave['crab']>) => { const save = newCampaign(); return { ...save, crab: { ...save.crab, seen: true, wins: 1, ...record } }; };

describe('再打一次', () => {
  const nav = { path: ['title', 'port'], open: () => {} } as never;
  const two = { ...setup, seats: setup.seats.slice(0, 2) };
  const crew = () => requestedBattle().setup.seats.map(({ hero }) => hero);
  const camp = (save: CampaignSave) => ({ save, update: () => {} }) as unknown as Campaign;
  const fresh = { ...newCampaign(), partners: ['chidori', 'homura', 'yukino'] } as CampaignSave;
  it('平常是同一批人；剛帶新夥伴出戰，下一場就有她', () => {
    requestBattle({ setup: two, practice: false });
    const save = { ...fresh, team: 2 };
    goAgain(two, false, camp(save))(nav);
    expect(requestedBattle().setup.seats).toEqual(two.seats);
    goAgain(two, false, camp(bring(save, 'yukino')))(nav);
    expect(crew()).toEqual(['chidori', 'homura', 'yukino']);
    expect(requestedBattle().setup.boss).toBe(two.boss);
  });
  it('練習場不看存檔的隊伍', () => {
    requestBattle({ setup: two, practice: true });
    goAgain(two, false, camp(bring({ ...fresh, team: 2 }, 'yukino')))(nav);
    expect(crew()).toEqual(['chidori', 'homura']);
  });
});

describe('記帳', () => {
  it('打贏拿 3 份素材和 1 顆核心，列出隊伍與數字', () => {
    const { save, summary } = won(newCampaign());
    expect(save.crab).toMatchObject({ wins: 1, ore: 3, core: 1, best: 5, fastest: 6 });
    expect(summary).toMatchObject({ won: true, ore: 3, core: 1, peak: 5, wave: 6, team: ['chidori', 'homura', 'yukino', 'yozuki'] });
    expect(save.pending).toEqual(['after:crab', 'join:yukino', 'unlock:stone']);
  });
  it('前幾波先領的素材，最後一併算進這場的戰利品', () => {
    const first = won(newCampaign(), { paid: 1, won: false });
    expect(first.summary).toBeNull();
    expect(first.save.crab.ore).toBe(1);
    const last = won(first.save, {}, first.trip);
    expect(last.save.crab.ore).toBe(3);
    expect(last.summary).toMatchObject({ ore: 3, core: 1 });
  });
  it('同一場重送、拿舊行程重送、重新整理後重送都不再發', () => {
    const first = won(newCampaign());
    for (const [save, run] of [[first.save, first.trip], [first.save, trip()], [restoreCampaign(JSON.parse(JSON.stringify(first.save))), trip()]] as const) {
      const again = won(save, {}, run);
      expect(again.save.crab).toMatchObject({ wins: 1, ore: 3, core: 1 });
      expect(again.save.pending).toEqual(first.save.pending);
    }
  });
  it('倒下後重試同一場，已領的不重發，打贏只補差額', () => {
    const fallen = won(newCampaign(), { paid: 1, won: false, dead: true });
    expect(fallen.summary).toMatchObject({ won: false, ore: 1 });
    const again = won(fallen.save, { paid: 1, won: false, dead: true }, fallen.trip);
    expect(again.save.crab.ore).toBe(1);
    expect(won(again.save, {}, again.trip).save.crab).toMatchObject({ ore: 3, core: 1 });
  });
  it('第一次打贏只標首次，不把每項都當新紀錄', () => {
    expect((won(newCampaign(), { flawless: true }).summary as Victory).records).toEqual({ first: true, peak: false, wave: false, flawless: false });
  });
  it('比以前好才算新紀錄', () => {
    const save = veteran({ best: 5, fastest: 6, flawless: 0 });
    const records = (change: Partial<HuntReport>) => (won(save, change).summary as Victory).records;
    expect(records({ peak: 5, wave: 6 })).toEqual({ first: false, peak: false, wave: false, flawless: false });
    expect(records({ peak: 6, wave: 5, flawless: true })).toEqual({ first: false, peak: true, wave: true, flawless: true });
    expect(records({ peak: 4, wave: 7 })).toMatchObject({ peak: false, wave: false });
    expect((won(veteran({ flawless: 2 }), { flawless: true }).summary as Victory).records.flawless).toBe(false);
  });
  it('素材夠打造才給「去鍛造」', () => {
    expect((won(newCampaign()).summary as Victory).forge).toBe('crab');
    expect((won(veteran({ owned: true })).summary as Victory).forge).toBeNull();
  });
});

describe('失敗時的建議', () => {
  /** 操作中的千鳥倒下，手上剩幾張、防守幾格。 */
  const fallen = (change: Partial<SeatState> = {}, team: Partial<BattleState> = {}): BattleState => ({
    ...base, aid: false, boss: 100, ...team,
    rows: base.rows.map((row, seat): SeatState => seat ? { ...row, health: 12, charge: 0, cards: [], marks: [], defense: 6 } :
      { ...row, health: 0, ward: false, charge: 0, loss: 4, extraLoss: 0, defense: 6, cards: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], marks: [], ...change }),
  });
  const advice = (state: BattleState, peak = 5) => adviceFor(state, setup, 0, peak);

  it('護符守得住才提護符', () => {
    expect(advice(fallen({ ward: true, cards: [0, 1, 0, 1, 0, 1, 0, 1] }))).toContain('護符');
    expect(advice(fallen({ ward: true }))).not.toContain('護符');
    expect(advice(fallen({ ward: false, cards: [0, 1, 0, 1, 0, 1, 0, 1] }))).not.toContain('護符');
  });
  it('援護斬一張就守得住才說', () => {
    const cards = [0, 1, 0, 1, 0, 1, 2, 2, 2];
    expect(advice(fallen({ cards }, { aid: true }))).toContain('援護斬還沒用，請焰華斬一張');
    expect(advice(fallen({ cards }))).not.toContain('援護');
  });
  /** 手上那幾張牌的明細，建議要看牌有沒有被冰封、有沒有印記。 */
  const hand = (cards: number[], mark: (i: number) => object | null = () => null) =>
    ({ cards, hand: cards.map((color, id) => ({ id, color, mark: mark(id) })) }) as Partial<SeatState>;
  const thunderless = [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], withThunder = [...thunderless, 2];

  it('充能滿了而且放得出來才提主動技', () => {
    expect(advice(fallen({ charge: 20, ...hand(withThunder) }))).toContain('主動技充滿了');
    // 手上沒有雷牌、或雷牌被冰封，放不出來
    expect(advice(fallen({ charge: 20, ...hand(thunderless) }))).not.toContain('主動技');
    expect(advice(fallen({ charge: 20, ...hand(withThunder, i => i === 11 ? { icon: '❄', label: '冰封', locked: true } : null) }))).not.toContain('主動技');
  });
  it('焰華要首領牌陣有火牌、夜月要血夠才算放得出來', () => {
    const seat = (who: number, change: Partial<SeatState>, rivalCards: number[] = []) => {
      const state = fallen({}, { rivalCards });
      state.rows[who] = { ...state.rows[who]!, charge: 20, ...change };
      return adviceFor(state, setup, who, 5);
    };
    const down = { health: 0, loss: 4, defense: 6, ward: false, cards: thunderless, hand: [] };
    expect(seat(1, down, [1, 2])).not.toContain('主動技');
    expect(seat(1, down, [0])).toContain('主動技');
    expect(seat(3, { ...down, loss: 2 })).not.toContain('主動技');
    expect(seat(3, down)).toContain('主動技');
  });
  it('守備擋不掉的傷害就夠打倒人時，不說守得住', () => {
    const close = [0, 1, 0, 1, 0, 1, 0, 1], cut = [0, 1, 0, 1, 0, 1, 2, 2, 2];
    for (const state of [fallen({ ward: true, cards: close }, { roarLoss: 4 }), fallen({ cards: cut }, { aid: true, roarLoss: 4 }), fallen({ cards: close }, { roarLoss: 5 })])
      expect(advice(state)).toContain('特殊傷害');
    // 咆哮比倒下前的血少：補上守備真的不會倒
    expect(advice(fallen({ ward: true, cards: close }, { roarLoss: 3 }))).toContain('護符');
  });
  it('炸彈印記造成的傷害也算擋不掉', () => {
    const bombs = hand([0, 1, 0, 1, 0, 1, 0, 1], i => i < 2 ? { icon: '💣', label: '爆裂印記' } : null);
    const state = fallen({ ward: true, loss: 2, ...bombs });
    const text = adviceFor(state, { ...setup, boss: 'lava' }, 0, 5);
    expect(text).toContain('特殊傷害');
    expect(text).not.toContain('護符');
  });
  it('只差一兩張', () => expect(advice(fallen({ cards: [0, 1, 0, 1, 0, 1, 0, 1] }))).toContain('只差 2 張'));
  it('連數很低', () => {
    expect(advice(fallen(), 2)).toContain('最高只有 2 連');
    expect(advice(fallen(), 0)).toContain('還沒打出連消');
  });
  it('守備夠卻還是倒下，講首領的特殊傷害', () => expect(advice(fallen({ cards: [0, 1] }))).toContain('特殊傷害'));
  it('其他情況照實講還差幾張', () => expect(advice(fallen())).toContain('還差 5 張'));
  it('倒下的是隊友就講隊友', () => {
    const state = fallen();
    state.rows[0] = { ...state.rows[0]!, health: 8, cards: [] };
    state.rows[2] = { ...state.rows[2]!, health: 0, loss: 4, extraLoss: 0, hand: [], ward: true, cards: [0, 1, 0, 1, 0, 1, 0, 1] };
    expect(advice(state)).toContain('雪乃的護符');
    expect((settleHunt(newCampaign(), { trip: trip(), report: report({ won: false, dead: true, paid: 0 }), state, setup }).summary as Defeat).fallen).toEqual(['yukino']);
  });
});

describe('補播順序', () => {
  it('戰後對話、夥伴加入、解鎖依序，播一件記一件，重新整理接著播', () => {
    let save = won(newCampaign()).save;
    const played: string[] = [];
    for (let event = nextEvent(save); event; event = nextEvent(save)) {
      played.push(event.id);
      save = restoreCampaign(JSON.parse(JSON.stringify(markPlayed(save, event.id))));
    }
    expect(played).toEqual(['after:crab', 'join:yukino', 'unlock:stone']);
    expect(nextEvent(save)).toBeNull();
  });
  it('連著的解鎖合成一張，其他一次一件', () => {
    const save = { ...newCampaign(), pending: ['unlock:lava', 'unlock:frost', 'unlock:sand', 'chapter:2'] };
    expect(cardBatch(save).map(event => event.id)).toEqual(['unlock:lava', 'unlock:frost', 'unlock:sand']);
    expect(cardBatch({ ...save, pending: ['join:yukino', 'unlock:stone'] }).map(event => event.id)).toEqual(['join:yukino']);
  });
  it('章節過場和結局先演完，才公布新開放的首領；夥伴加入不受影響', () => {
    const next = (...pending: string[]) => upNext({ save: { ...newCampaign(), pending } } as Pick<Campaign, 'save'>);
    expect(next('after:forest', 'unlock:lava', 'chapter:2')?.id).toBe('after:forest');
    expect(next('unlock:lava', 'unlock:frost', 'chapter:2')?.id).toBe('chapter:2');
    expect(next('unlock:thunder', 'chapter:3')?.id).toBe('chapter:3');
    expect(next('unlock:crab', 'ending')?.id).toBe('ending');
    expect(next('join:yukino', 'unlock:stone')?.id).toBe('join:yukino'); expect(next('unlock:stone')?.id).toBe('unlock:stone'); expect(next()).toBeNull();
    expect((['chapter:2', 'chapter:3', 'ending'] as const).map(id => storyOf(upNext({ save: { ...newCampaign(), pending: [id] } } as Pick<Campaign, 'save'>)!))).toEqual(['chapter-2', 'chapter-3', 'ending']);
  });
});
