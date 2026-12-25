import { describe, expect, it } from 'vitest';
import type { Hero } from '../../src/hunt/heroes';
import { heroes } from '../../src/hunt/heroes';
import { passiveFor } from '../../src/hunt/passives';
import { type BossId, bossIds } from '../../src/hunt/roster';
import { type CampaignSave, campaignVersion, restoreCampaign } from '../../src/game/campaign/save';
import { dressed } from '../../src/game/portrait/worn';
import { apply, arm, command, edgeOn, enlist, gearAt, joinText, learn, limit, matches, nameLimit, passives, passiveText, rename, resize, rest, store, trade, traitText, wear } from '../../src/game/screens/formation/data';

const won = (ids: readonly BossId[], wins = 1, more: object = {}) => Object.fromEntries(ids.map(id => [id, { seen: true, wins, ...more }]));
const campaign = (value: object = {}) => restoreCampaign({ version: campaignVersion, team: 2, maxTeam: 4, ...value });
/** 四位都加入，巨蟹和玄龜的劍都打好了。 */
const full = (value: object = {}) => campaign({ ...won(['crab', 'stone'], 3, { owned: true }), team: 4, party: ['chidori', 'homura', 'yukino', 'yozuki'], ...value });
const again = (save: CampaignSave) => restoreCampaign(JSON.parse(JSON.stringify(save)));
const sound = (save: CampaignSave) => {
  expect(new Set(save.party).size).toBe(4);
  for (const hero of save.party.slice(0, save.team)) expect(save.partners).toContain(hero);
};

describe('編成', () => {
  it('換位時劍、被動和作戰風格都跟著人走，重開後一樣', () => {
    let save = command(learn(arm(full(), 1, 'crab'), 1, 'stone'), 1, 'assault');
    save = again(trade(save, 1, 3));
    expect(save.party).toEqual(['chidori', 'yozuki', 'yukino', 'homura']);
    expect(gearAt(save, 3)).toMatchObject({ weapon: 'crab', passive: 'stone' });
    expect(save.cpuStyles[3]).toBe('assault');
    expect(gearAt(save, 1)).toMatchObject({ weapon: 'basic', passive: null });
    // 換回來就和原本一樣
    expect(trade(trade(save, 0, 2), 2, 0)).toEqual(save);
  });

  it('怎麼換都不會出現重複的人，也不會讓沒加入的人上場', () => {
    for (const start of [campaign(), campaign(won(['crab'])), full()]) {
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (const size of [1, 2, 3, 4, 9]) {
        const save = enlist(resize(trade(start, a, b), size), 3);
        sound(save); sound(again(save));
        expect(save.team).toBeGreaterThanOrEqual(2);
        expect(save.team).toBeLessThanOrEqual(limit(save));
        sound(rest(save, a));
      }
    }
  });

  it('人數上限跟著夥伴；待命的人排到隊尾，出戰的人退下後往前補', () => {
    expect(limit(campaign())).toBe(2);
    expect(limit(campaign(won(['crab'])))).toBe(3);
    const two = resize(full(), 2), three = enlist(two, 3);
    expect(three.party).toEqual(['chidori', 'homura', 'yozuki', 'yukino']);
    expect(three.team).toBe(3);
    expect(rest(three, 1).party.slice(0, 2)).toEqual(['chidori', 'yozuki']);
    // 隊長和最後兩個人不能退
    expect(rest(three, 0)).toBe(three);
    expect(rest(two, 1)).toBe(two);
    expect(joinText('yozuki')).toBe('打贏玄龜就會加入');
  });

  it('沒打造的劍、沒學會的被動、沒加入的人都不能換', () => {
    const save = campaign({ ...won(['crab'], 2) });
    expect(arm(save, 0, 'crab')).toBe(save);
    expect(learn(save, 0, 'crab')).toBe(save);
    const absent = save.party.indexOf('yozuki');
    expect(arm(save, absent, 'basic')).toBe(save);
    expect(trade(save, 0, absent)).toBe(save);
    expect(wear(save, 'yozuki', 'default', [])).toBe(save);
  });

  it('換衣服記在角色身上，重開後還穿著', () => {
    const outfits = ['courier', 'night'], save = again(wear(full(), 'chidori', 'night', outfits));
    expect(save.costumes.worn.chidori).toBe('night');
    expect(again(wear(save, 'chidori', 'default', outfits)).costumes.worn.chidori).toBe('default');
    expect(wear(save, 'chidori', '沒有這套', outfits)).toBe(save);
  });

  it('立繪和特寫跟著衣服換，沒有圖的衣服用原本那套', () => {
    for (const kind of ['portraits', 'cutins'] as const) {
      expect(dressed(kind, 'chidori', 'night')).toBe('chidori-night');
      expect(dressed(kind, 'chidori', 'default')).toBe('chidori');
      expect(dressed(kind, 'homura', 'night')).toBe('homura');
    }
  });

  it('五組預設：儲存、命名、套用', () => {
    const start = arm(full(), 0, 'crab');
    let save = rename(store(start, 4), 4, '  打烏龜用的超長隊伍名稱 ');
    expect([...save.presets[4]!.name]).toHaveLength(nameLimit);
    expect(matches(save, save.presets[4]!)).toBe(true);
    save = again(arm(trade(resize(save, 2), 0, 2), 0, 'stone'));
    expect(matches(save, save.presets[4]!)).toBe(false);
    save = apply(save, 4);
    expect(save.party).toEqual(start.party);
    expect(save.team).toBe(4);
    expect(gearAt(save, 0).weapon).toBe('crab');
    expect(rename(save, 4, ' ').presets[4]!.name).toBe('隊伍 5');
    expect(apply(save, 3)).toBe(save);
  });

  it('預設裡有還沒加入的人，套用後由已加入的人補上', () => {
    const save = campaign({ ...won(['crab']), presets: [{ name: '', team: 3, party: ['yozuki', 'yukino', 'homura', 'chidori'] }] });
    sound(apply(save, 0));
  });

  it('一句話說明的數字和正式效果一致，每種都有', () => {
    expect([...passives].sort()).toEqual([...bossIds].sort());
    for (const id of passives) {
      const official = passiveFor(id)!.effect, digits = passiveText[id].match(/\d+/g) ?? [];
      expect(official.match(/\d+/g) ?? [], id).toEqual(expect.arrayContaining(digits));
    }
    expect(Object.keys(traitText).sort()).toEqual(Object.keys(heroes).sort());
  });

  it('有利、不利照角色屬性對首領的弱點和抗性', () => {
    const edges = (boss: BossId) => (['homura', 'yukino', 'chidori', 'yozuki'] as Hero[]).map(hero => edgeOn(hero, boss));
    expect(edges('crab')).toEqual(['bad', null, 'good', null]);
    expect(edges('forest')).toEqual([null, null, 'bad', 'good']);
  });
});
