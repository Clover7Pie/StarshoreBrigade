import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { beginHunt, dismissNotices, keepWave, markPlayed, recordOutcome, type HuntResult } from '../../src/game/campaign/hunt';
import { chapterOf, isOpen, missingWins, nextBoss, openBosses } from '../../src/game/campaign/road';
import { newCampaign, noticeText, restoreCampaign, type CampaignSave } from '../../src/game/campaign/save';
import { exportCampaign, importCampaign } from '../../src/game/campaign/transfer';
import { bossIds, type BossId } from '../../src/hunt/roster';

type Json = Record<string, any>;
const read = (file: string) => readFileSync(new URL('../fixtures/saves/' + file, import.meta.url), 'utf8');
const sample = (name: string, generation: number): Json =>
  JSON.parse(JSON.parse(read(name + '.json'))['starshore.hunt.port.' + generation]);
const legacy = [['v20', 20], ['v21-sword', 21], ['v21-skill', 21], ['v21-party', 21], ['v25-skill', 25], ['v25', 25]] as const;

const victory: HuntResult = { won: true, paid: 3, skip: false, wave: 6, peak: 5, flawless: false };
let trips = 0;
function win(save: CampaignSave, boss: BossId, result: Partial<HuntResult> = {}) {
  const begun = beginHunt(save, boss, 'trip-' + ++trips);
  const { save: next, events } = recordOutcome(begun.save, begun.trip, { ...victory, ...result });
  return { save: next, events: events.map(event => event.id) };
}
// 依序打贏，回傳每一戰送出的事件。
function play(save: CampaignSave, bosses: readonly BossId[]) {
  const events = bosses.map(boss => {
    const step = win(save, boss);
    save = step.save;
    return step.events;
  });
  return { save, events };
}
const orders = <T>(items: readonly T[]): T[][] => items.length < 2 ? [[...items]] :
  items.flatMap((item, i) => orders(items.filter((_, j) => j !== i)).map(rest => [item, ...rest]));
const chapterOne = ['crab', 'stone', 'forest'] as const;
const chapterTwo = ['lava', 'frost', 'sand'] as const;
const chapterThree = ['thunder', 'silk'] as const;

describe('新的冒險', () => {
  it('從序章開始，只有千鳥和焰華、只能打巨蟹', () => {
    const save = newCampaign();
    expect(save).toMatchObject({
      version: 26, scene: 'prologue', partners: ['chidori', 'homura'], team: 2, target: 'crab',
      story: [], pending: [], hints: [], notices: [], interrupted: null,
    });
    expect(save.party.slice(0, 2)).toEqual(['chidori', 'homura']);
    expect(openBosses(save)).toEqual(['crab']);
    expect(nextBoss(save)).toBe('crab');
    expect(chapterOf(save)).toEqual({ chapter: 1, cleared: false });
    for (const boss of bossIds.filter(id => id !== 'crab')) {
      expect(isOpen(save, boss)).toBe(false);
      expect(() => beginHunt(save, boss, 'x')).toThrow('尚未解鎖');
    }
    expect(missingWins(save, 'thunder')).toEqual(['lava', 'frost', 'sand']);
  });

  it('預留造型、速度與音量、保底與代幣、中斷的討伐', () => {
    const save = newCampaign();
    expect(save.preferences).toMatchObject({ speed: 1, musicVolume: 1, soundVolume: 1 });
    expect(save.costumes.owned.chidori).toEqual(['default']);
    expect(save.costumes.worn.chidori).toBe('default');
    expect(save.gacha).toEqual({ tokens: 0, pity: {} });
    expect(save).toHaveProperty('interrupted', null);
  });
});

describe('解鎖順序', () => {
  it('第一章逐隻開放，雪乃與夜月依序加入', () => {
    let { save, events } = play(newCampaign(), ['crab']);
    expect(events).toEqual([['after:crab', 'join:yukino', 'unlock:stone']]);
    expect(save.partners).toEqual(['chidori', 'homura', 'yukino']);
    expect(openBosses(save)).toEqual(['crab', 'stone']);
    ({ save, events } = play(save, ['stone']));
    expect(events).toEqual([['after:stone', 'join:yozuki', 'unlock:forest']]);
    expect(save.partners).toEqual(['chidori', 'homura', 'yukino', 'yozuki']);
    expect(openBosses(save)).toEqual(chapterOne);
    ({ save, events } = play(save, ['forest']));
    expect(events).toEqual([['after:forest', 'unlock:lava', 'unlock:frost', 'unlock:sand', 'chapter:2']]);
    expect(openBosses(save)).toEqual([...chapterOne, ...chapterTwo]);
    expect(chapterOf(save)).toEqual({ chapter: 2, cleared: false });
  });

  const routes = orders(chapterTwo).flatMap(two => orders(chapterThree).map(three => [two, three] as const));
  it.each(routes)('第二章 %j、第三章 %j 都能打到結局', (two, three) => {
    let { save } = play(newCampaign(), chapterOne);
    two.forEach((boss, i) => {
      expect(missingWins(save, 'silk')).toHaveLength(3 - i);
      const step = win(save, boss);
      save = step.save;
      const last = i === 2;
      expect(step.events).toEqual(['after:' + boss, ...last ? ['unlock:thunder', 'unlock:silk', 'chapter:3'] : []]);
      expect(chapterThree.map(id => isOpen(save, id))).toEqual([last, last]);
      expect(chapterOf(save).chapter).toBe(last ? 3 : 2);
    });
    const [first, second] = three;
    let step = win(save, first);
    expect(step.events).toEqual(['after:' + first]);
    expect(isOpen(step.save, 'dragon')).toBe(false);
    step = win(step.save, second);
    expect(step.events).toEqual(['after:' + second, 'unlock:dragon']);
    expect(isOpen(step.save, 'eclipse')).toBe(false);
    step = win(step.save, 'dragon');
    expect(step.events).toEqual(['after:dragon', 'unlock:eclipse']);
    expect(nextBoss(step.save)).toBe('eclipse');
    step = win(step.save, 'eclipse');
    expect(step.events).toEqual(['after:eclipse', 'ending']);
    expect(chapterOf(step.save)).toEqual({ chapter: 3, cleared: true });
    expect(nextBoss(step.save)).toBeNull();
    expect([...openBosses(step.save)].sort()).toEqual([...bossIds].sort());
  });

  it('每一段事件都等畫面播完才移出待播，重新載入仍在', () => {
    let { save } = play(newCampaign(), ['crab']);
    expect(save.pending).toEqual(['after:crab', 'join:yukino', 'unlock:stone']);
    save = markPlayed(save, 'after:crab');
    save = restoreCampaign(JSON.parse(JSON.stringify(save)));
    expect(save.pending).toEqual(['join:yukino', 'unlock:stone']);
    save = markPlayed(markPlayed(save, 'join:yukino'), 'unlock:stone');
    expect(save.pending).toEqual([]);
    expect(save.story).toEqual(['after:crab', 'join:yukino']);
    expect(markPlayed(markPlayed(save, 'prologue'), 'prologue').story).toEqual(['after:crab', 'join:yukino', 'prologue']);
  });

  it('重複打贏不重送事件，不論上一次的演出播完沒有', () => {
    const { save } = play(newCampaign(), ['crab']);
    const again = win(save, 'crab');
    expect(again.events).toEqual([]);
    expect(again.save.pending).toEqual(save.pending);
    const played = save.pending.reduce(markPlayed, save);
    const third = win(played, 'crab');
    expect(third.events).toEqual([]);
    expect(third.save).toMatchObject({ pending: [], crab: { wins: 2, core: 2, ore: 6 } });
  });
});

describe('討伐結果', () => {
  it('輸入的存檔和行程不會被改動，結果由回傳值取得', () => {
    const save = newCampaign();
    const before = structuredClone(save);
    const begun = beginHunt(save, 'crab', 'a');
    const trip = structuredClone(begun.trip);
    const result = recordOutcome(begun.save, begun.trip, victory);
    expect(save).toEqual(before);
    expect(begun.trip).toEqual(trip);
    expect(begun.save.crab).toMatchObject({ seen: true, wins: 0 });
    expect(result.save.crab).toMatchObject({ wins: 1, ore: 3, core: 1, best: 5, fastest: 6, flawless: 0 });
  });

  it('同一場重複回報只算一次，素材只補差額', () => {
    let { save, trip } = beginHunt(newCampaign(), 'crab', 'a');
    ({ save, trip } = recordOutcome(save, trip, { ...victory, won: false, paid: 1 }));
    expect(save.crab).toMatchObject({ ore: 1, wins: 0, best: 0 });
    const first = recordOutcome(save, trip, victory);
    expect(first.save.crab).toMatchObject({ ore: 3, core: 1, wins: 1 });
    const second = recordOutcome(first.save, first.trip, victory);
    expect(second.events).toEqual([]);
    expect(second.save).toEqual(first.save);
  });

  it.each([{ paid: 4 }, { paid: -1 }, { peak: NaN }, { wave: 1.5 }])('不合理的回報 %j 不寫入', broken => {
    const { save, trip } = beginHunt(newCampaign(), 'crab', 'a');
    const result = recordOutcome(save, trip, { ...victory, ...broken });
    expect(result.save).toEqual(save);
    expect(result.trip).toEqual(trip);
    expect(result.events).toEqual([]);
  });

  it('輸掉不解鎖，首次出發前送出戰前對話，看過就不再送', () => {
    const begun = beginHunt(newCampaign(), 'crab', 'a');
    expect(begun.events.map(event => event.id)).toEqual(['before:crab']);
    const lost = recordOutcome(begun.save, begun.trip, { ...victory, won: false, paid: 2 });
    expect(lost.events).toEqual([]);
    expect(openBosses(lost.save)).toEqual(['crab']);
    expect(beginHunt(markPlayed(lost.save, 'before:crab'), 'crab', 'b').events).toEqual([]);
  });

  it('中斷的討伐續打不重領報酬，打贏後清掉；其他場次不影響它', () => {
    let { save, trip } = beginHunt(newCampaign(), 'crab', 'solo');
    ({ save, trip } = recordOutcome(save, trip, { ...victory, won: false, paid: 1 }));
    save = keepWave(save, trip, 3, '{"wave":3}');
    ({ save, trip } = recordOutcome(save, trip, { ...victory, won: false, paid: 2 }));
    expect(save.interrupted).toMatchObject({ wave: 3, snapshot: '{"wave":3}', trip: { id: 'solo', paid: 2 } });
    // 中斷後先在連線打贏同一隻首領，單機那一場仍可續打。
    ({ save } = win(save, 'crab'));
    expect(save.crab.ore).toBe(5);
    save = restoreCampaign(JSON.parse(JSON.stringify(save)));
    const resumed = recordOutcome(save, save.interrupted!.trip, { ...victory, won: false, paid: 2 });
    expect(resumed.save.crab.ore).toBe(5);
    const done = recordOutcome(resumed.save, resumed.trip, victory);
    expect(done.save.crab).toMatchObject({ ore: 6, wins: 2, core: 2 });
    expect(done.save.interrupted).toBeNull();
  });
});

describe('舊存檔升級', () => {
  it.each(legacy)('%s 的素材、核心、劍、紀錄與設定全部保留', (name, generation) => {
    const old = sample(name, generation), save = restoreCampaign(old);
    for (const id of bossIds) if (old[id]) expect(save[id]).toMatchObject(old[id]);
    expect(save).toMatchObject({ team: old.team, manual: old.manual, sound: old.sound, version: 26 });
    if (old.preferences) expect(save.preferences).toMatchObject(old.preferences);
    if (old.maxTeam) expect(save.maxTeam).toBe(old.maxTeam);
    expect(save.target).toBe(old.target);
    if (old.wear) expect(save.loadouts[0][save.party[0] === 'yozuki' ? 'yozuki' : 'chidori'].weapon).toBe(old.wear);
    if (old.loadouts) {
      expect(save.loadouts).toEqual(old.loadouts);
      expect(save.cpuStyles).toEqual(old.cpuStyles);
      expect(save.presets).toHaveLength(5);
      old.presets.forEach((preset: Json | null, i: number) => {
        if (!preset) return expect(save.presets[i]).toBeNull();
        const { party: _, ...rest } = preset;
        expect(save.presets[i]).toMatchObject(rest);
      });
    }
  });

  it.each(legacy)('%s 出發過的首領開放、四位夥伴可用、劇情沒看過，直接到港口', (name, generation) => {
    const old = sample(name, generation), save = restoreCampaign(old);
    expect(save).toMatchObject({
      partners: ['chidori', 'homura', 'yukino', 'yozuki'], story: [], pending: [], scene: 'port',
    });
    for (const id of bossIds) {
      const visited = old[id] && (old[id].seen || old[id].wins + old[id].ore + old[id].best > 0);
      if (visited) expect(isOpen(save, id), id).toBe(true);
    }
    // 巨蟹贏過，玄龜照新規則開放；沒去過的第三章蛛后仍要照順序。
    expect(isOpen(save, 'stone')).toBe(true);
    expect(isOpen(save, 'silk')).toBe(false);
  });

  it.each(legacy)('%s 升級兩次結果相同，也不改動原本的資料', (name, generation) => {
    const old = sample(name, generation), copy = structuredClone(old);
    const once = restoreCampaign(old);
    expect(old).toEqual(copy);
    expect(restoreCampaign(old)).toEqual(once);
    const text = JSON.stringify(once);
    expect(JSON.stringify(restoreCampaign(JSON.parse(text)))).toBe(text);
  });

  it('舊玩家下次打贏時補播沒看過的戰後對話，不重送夥伴加入', () => {
    const save = restoreCampaign(sample('v25', 25));
    const begun = beginHunt(save, 'crab', 'a');
    expect(begun.events.map(event => event.id)).toEqual(['before:crab']);
    const again = win(save, 'crab');
    expect(again.events).toEqual(['after:crab']);
    expect(win(again.save, 'crab').events).toEqual([]);
    // 雷鳴天鵬出發過但沒贏，單獨打贏它不會讓白龍誤判為新解鎖。
    expect(win(save, 'thunder').events).toEqual(['after:thunder']);
    // 熔獄炎蜥出發過，打贏巨鹿時只亮起另外兩處。
    expect(win(win(save, 'stone').save, 'forest').events)
      .toEqual(['after:forest', 'unlock:frost', 'unlock:sand', 'chapter:2']);
  });

  it('全部打贏過的舊玩家重打時，章節過場與結局各補播一次', () => {
    const wins = Object.fromEntries(bossIds.map(id => [id, { wins: 1, core: 1, ore: 3 }]));
    const save = restoreCampaign({ ...sample('v25', 25), ...wins });
    expect(openBosses(save)).toHaveLength(10);
    const { save: done, events } = play(save, ['forest', 'sand', 'lava', 'eclipse', 'eclipse']);
    expect(events).toEqual([
      ['after:forest', 'chapter:2'], ['after:sand', 'chapter:3'], ['after:lava'], ['after:eclipse', 'ending'], [],
    ]);
    expect(done.partners).toHaveLength(4);
  });

  it('目標首領還沒解鎖時改指向主線的下一隻', () => {
    expect(restoreCampaign({ ...sample('v25', 25), target: 'silk' }).target).toBe('forest');
  });

  it('舊的快速演出改成 2 倍速，原設定仍留著', () => {
    expect(restoreCampaign(sample('v25', 25)).preferences).toMatchObject({ speed: 2, effects: 'fast' });
    expect(restoreCampaign(sample('v21-party', 21)).preferences.speed).toBe(1);
    const slower = restoreCampaign(sample('v25', 25));
    slower.preferences.speed = 1;
    expect(restoreCampaign(slower).preferences.speed).toBe(1);
  });
});

describe('重複角色', () => {
  it('由前到後保留第一個，其餘換成沒上場的夥伴', () => {
    const old = sample('v25', 25), save = restoreCampaign(old);
    expect(old.party).toEqual(['yozuki', 'chidori', 'chidori', 'yozuki']);
    expect(save.party).toEqual(['yozuki', 'chidori', 'homura', 'yukino']);
    expect(save.presets.map(preset => preset?.party)).toEqual([
      ['chidori', 'homura', 'yukino', 'yozuki'],
      ['yozuki', 'yukino', 'homura', 'chidori'],
      ['yozuki', 'chidori', 'homura', 'yukino'],
      undefined, undefined,
    ]);
  });

  it('每次替換都有說明，看過才清掉', () => {
    const save = restoreCampaign(sample('v25', 25));
    expect(save.notices.map(noticeText)).toEqual([
      '目前編成第 3 席的千鳥重複，已換成焰華。',
      '目前編成第 4 席的夜月重複，已換成雪乃。',
      '編成預設「四人齊全」第 4 席的夜月重複，已換成千鳥。',
      '編成預設「三位夜月」第 2 席的夜月重複，已換成千鳥。',
      '編成預設「三位夜月」第 4 席的夜月重複，已換成雪乃。',
    ]);
    expect(restoreCampaign(save).notices).toEqual(save.notices);
    const read = dismissNotices(save);
    expect(read.notices).toEqual([]);
    expect(restoreCampaign(read).notices).toEqual([]);
  });

  it('四席全是同一人、五組預設都重複也能換完', () => {
    const party = ['yukino', 'yukino', 'yukino', 'yukino'];
    const presets = Array.from({ length: 5 }, () => ({ name: '', team: 4, party }));
    const save = restoreCampaign({ version: 25, crab: { wins: 1 }, team: 4, party, presets });
    for (const lineup of [save, ...save.presets]) expect(lineup!.party).toEqual(['yukino', 'chidori', 'homura', 'yozuki']);
    expect(save.notices).toHaveLength(18);
    expect(noticeText(save.notices[3])).toBe('編成預設第 1 組第 2 席的雪乃重複，已換成千鳥。');
  });

  it('還沒加入的夥伴不能佔出戰席，人數不超過夥伴數', () => {
    const save = restoreCampaign({ ...newCampaign(), team: 4, party: ['chidori', 'yozuki', 'homura', 'yukino'] });
    expect(save.team).toBe(2);
    expect(save.party).toEqual(['chidori', 'homura', 'yozuki', 'yukino']);
  });
});

describe('欄位缺漏或型別錯誤', () => {
  it('只補壞掉的欄位，其他內容照舊', () => {
    const save = play(newCampaign(), ['crab', 'stone']).save;
    const broken = restoreCampaign({
      ...save, stone: { ...save.stone, ore: '3', wins: 1 }, partners: 'all', story: [1, 'prologue', 'prologue'], pending: {},
      scene: 7, costumes: { owned: { chidori: [null, 'festival'] }, worn: { chidori: 'festival', homura: 'stolen' } },
      preferences: { speed: 9, musicVolume: 'loud', soundVolume: 0.3 }, gacha: { tokens: -1, pity: { first: 7, bad: 'x' } },
      interrupted: { trip: null, wave: 2, snapshot: 'x' }, hints: null, notices: [{ seat: 99 }],
    });
    expect(broken).toMatchObject({
      crab: save.crab, stone: { ore: 0, wins: 1 }, partners: ['chidori', 'homura', 'yukino', 'yozuki'],
      story: ['prologue'], pending: [], scene: 'port', hints: [], notices: [], interrupted: null,
      preferences: { speed: 1, musicVolume: 1, soundVolume: 0.3 }, gacha: { tokens: 0, pity: { first: 7 } },
    });
    expect(broken.costumes.owned.chidori).toEqual(['default', 'festival']);
    expect(broken.costumes.worn).toMatchObject({ chidori: 'festival', homura: 'default' });
  });

  it.each([undefined, null, 5, 'x', [], {}])('各欄都是 %j 時仍能開出完整存檔', junk => {
    const keys = Object.keys(newCampaign()).filter(key => key !== 'version');
    for (const version of [undefined, 20, 25, 26]) {
      const save = restoreCampaign({ ...Object.fromEntries(keys.map(key => [key, junk])), version });
      expect(Object.keys(save).sort()).toEqual(Object.keys(newCampaign()).sort());
      expect(JSON.parse(JSON.stringify(save))).toEqual(save);
      expect(openBosses(save)).toEqual(['crab']);
      expect(new Set(save.party).size).toBe(4);
    }
  });

  it('主將也能保存作戰風格', () => {
    expect(restoreCampaign({ ...newCampaign(), cpuStyles: ['assault', 'guard', 'x'] }).cpuStyles)
      .toEqual(['assault', 'guard', 'balanced', 'balanced']);
  });
});

describe('進度轉移', () => {
  // 每個欄位都有內容，才看得出有沒有漏帶。
  function rich() {
    let { save } = play(restoreCampaign(sample('v25', 25)), ['crab', 'stone', 'forest']);
    save = markPlayed(save, 'after:crab');
    const { save: begun, trip } = beginHunt(save, 'frost', 'solo');
    save = keepWave(begun, trip, 2, '{"wave":2,"rows":[[0,1]]}');
    return {
      ...save, hints: ['charge'], gacha: { tokens: 12, pity: { first: 34 } },
      costumes: { owned: { ...save.costumes.owned, chidori: ['default', 'festival'] }, worn: { ...save.costumes.worn, chidori: 'festival' } },
      preferences: { ...save.preferences, speed: 1 as const, musicVolume: 0.4, soundVolume: 0 },
    };
  }

  it('匯入後和匯出前逐項相同', () => {
    for (const save of [rich(), newCampaign(), ...legacy.map(([name, generation]) => restoreCampaign(sample(name, generation)))]) {
      expect(importCampaign(exportCampaign(save))).toEqual(save);
    }
  });

  it.each(['v25-skill', 'v25'])('舊版匯出的 %s 轉移檔可以匯入，和直接升級相同', name => {
    expect(importCampaign(read(name + '.transfer.json'))).toEqual(restoreCampaign(sample(name, 25)));
  });

  it.each([undefined, 20, 21, 24, 25])('版本欄為 %s 的舊內容仍接受', version => {
    const save = importCampaign(JSON.stringify({ ...sample('v21-party', 21), version }));
    expect(save).toMatchObject({ version: 26, crab: { wins: 3, owned: true }, partners: { length: 4 } });
  });

  it('更新的版本、空白、損毀與型別錯誤都拒絕並說明原因', () => {
    const file = JSON.parse(exportCampaign(rich()));
    const change = (progress: object) => JSON.stringify({ ...file, progress: { ...file.progress, ...progress } });
    expect(() => importCampaign('  ')).toThrow('空白存檔');
    expect(() => importCampaign('{"team":')).toThrow('無法讀取存檔');
    expect(() => importCampaign('[]')).toThrow('存檔內容無效');
    expect(() => importCampaign('{"format":"other","version":2,"progress":{}}')).toThrow('不受支援');
    expect(() => importCampaign(JSON.stringify({ ...file, version: 3 }))).toThrow('更新的版本');
    expect(() => importCampaign(change({ version: 27 }))).toThrow('更新的版本');
    expect(() => importCampaign(JSON.stringify({ ...file.progress, version: 27 }))).toThrow('更新的版本');
    for (const broken of [
      { crab: { ore: '9' } }, { partners: ['nobody'] }, { story: 'all' }, { pending: ['unknown'] }, { interrupted: { wave: 2 } },
      { gacha: { tokens: -1, pity: {} } }, { costumes: [] }, { preferences: { speed: 5 } }, { scene: 'moon' }, { notices: [{}] },
    ]) expect(() => importCampaign(change(broken)), JSON.stringify(broken)).toThrow('存檔內容無效');
  });

  it('帶著重複角色的舊轉移檔，匯入預覽就看得到替換說明', () => {
    expect(importCampaign(read('v25.transfer.json')).notices).toHaveLength(5);
  });
});
