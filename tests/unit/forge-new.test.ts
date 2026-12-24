import { describe, expect, it } from 'vitest';
import { heroIds } from '../../src/hunt/heroes';
import { bossIds } from '../../src/hunt/roster';
import { recipe, type Weapon, validPair } from '../../src/hunt/rules';
import { newCampaign, restoreCampaign, type CampaignSave } from '../../src/game/campaign/save';
import { craft, equip, firstPick, forgeSwords, huntFor, sample, skillOf, stateOf, unlockText, weaponOf } from '../../src/game/screens/forge/data';
import { oreSpot } from '../../src/game/screens/forge/view';
import { assets, assetUrl } from '../../src/game/shell/catalog';
import { expedition } from '../../src/game/port/depart';

const stocked = (save = newCampaign(), id: 'crab' | 'stone' = 'crab', extra = 0): CampaignSave =>
  ({ ...save, [id]: { ...save[id], seen: true, ore: recipe.ore + extra, core: recipe.core + extra } });

describe('劍的清單', () => {
  it('十把首領劍加基本劍，每把都有大圖和小圖示', () => {
    expect([...forgeSwords].sort()).toEqual(['basic', ...bossIds].sort());
    for (const id of forgeSwords) {
      const entry = assets.get('swords/' + id)!;
      expect(assetUrl(entry, 'large')).toContain('large');
      expect(assetUrl(entry, 'icon')).toContain('icon');
    }
  });

  it('assetUrl 原本的兩種尺寸不變，沒有的尺寸退回 full', () => {
    const sword = assets.get('swords/crab')!;
    expect(assetUrl(sword, 'full')).toContain('full');
    expect(assetUrl(sword, 'small')).toContain('small');
    const room = assets.get('scenes/harbor-foe-crab')!;
    for (const size of ['small', 'large', 'icon'] as const) expect(assetUrl(room, size)).toBe(assetUrl(room, 'full'));
  });
});

describe('四種狀態', () => {
  const save = stocked();
  it('基本劍和打好的劍是已擁有，素材夠是可打造，不夠是差素材，沒解鎖是未解鎖', () => {
    expect(stateOf(save, 'basic')).toBe('owned');
    expect(stateOf(save, 'crab')).toBe('craftable');
    expect(stateOf(newCampaign(), 'crab')).toBe('short');
    expect(stateOf(save, 'stone')).toBe('locked');
    expect(stateOf({ ...save, crab: { ...save.crab, owned: true, ore: 0, core: 0 } }, 'crab')).toBe('owned');
  });
  it('解鎖條件說出要打倒誰', () => expect(unlockText(newCampaign(), 'stone')).toBe('打倒巨蟹後解鎖'));
  it('舊版存檔裡打好的劍和裝備照樣顯示', () => {
    const old = restoreCampaign({ version: 25, team: 2, maxTeam: 2, lava: { owned: true, wins: 1 }, wear: 'lava', party: ['chidori', 'homura', 'yukino', 'yozuki'] });
    expect(stateOf(old, 'lava')).toBe('owned');
    expect(weaponOf(old, 'chidori')).toBe('lava');
  });
  it('有可打造的就先看它', () => expect(firstPick(save)).toBe('crab'));
});

describe('打造', () => {
  it('只扣一次素材', () => {
    const first = craft(stocked(newCampaign(), 'crab', 2), 'crab');
    expect(first.crafted).toBe(true);
    expect(first.save.crab).toMatchObject({ owned: true, ore: 2, core: 2 });
    const again = craft(first.save, 'crab');
    expect(again.crafted).toBe(false);
    expect(again.save).toBe(first.save);
  });
  it('素材不夠、基本劍都打不出來', () => {
    expect(craft(newCampaign(), 'crab').crafted).toBe(false);
    expect(craft(newCampaign(), 'basic').crafted).toBe(false);
  });
});

describe('裝備', () => {
  const owned = craft(stocked(), 'crab').save;
  it('換的是那位夥伴目前席位的劍，別人和別的席位不動', () => {
    const { save, equipped } = equip(owned, 'homura', 'crab'), seat = save.party.indexOf('homura');
    expect(equipped).toBe(true);
    expect(weaponOf(save, 'homura')).toBe('crab');
    expect(weaponOf(save, 'chidori')).toBe(weaponOf(owned, 'chidori'));
    save.loadouts.forEach((choices, i) => heroIds.forEach(hero => expect(choices[hero]!.weapon).toBe(i === seat && hero === 'homura' ? 'crab' : owned.loadouts[i]![hero]!.weapon)));
    expect(huntFor(save, 'crab', 1).seats[seat]).toMatchObject({ hero: 'homura', weapon: 'crab' });
  });
  it('同一把劍可以好幾位一起用', () => {
    const both = equip(equip(owned, 'homura', 'crab').save, 'chidori', 'crab').save;
    expect([weaponOf(both, 'homura'), weaponOf(both, 'chidori')]).toEqual(['crab', 'crab']);
  });
  it('沒打好的劍、還沒加入的夥伴不能裝', () => {
    expect(equip(owned, 'homura', 'stone').equipped).toBe(false);
    expect(equip(owned, 'yozuki', 'crab').equipped).toBe(false);
  });
});

describe('前往討伐', () => {
  it('首領換成那一隻，隊伍照目前編成', () => {
    const save = newCampaign(), setup = huntFor(save, 'stone', 5);
    expect(setup).toEqual({ ...expedition(save, 5), boss: 'stone' });
  });
});

describe('劍技示意', () => {
  it.each(forgeSwords.filter(id => id !== 'basic'))('%s 畫出來的那一對真的能配', (id: Weapon) => {
    const skill = skillOf(id);
    if (skill.kind === 'mix') expect(validPair(skill.colors, 0, 1, false, id)).toBe(true);
    else {
      expect(skill.kind).toBe('spot');
      if (skill.kind !== 'spot') return;
      // 牌色全部不同時還能配，才是「顏色不同也能配」。
      const row = Array.from({ length: sample }, (_, i) => i);
      for (const [a, b] of skill.pairs) expect(validPair(row, a, b, false, id)).toBe(true);
    }
  });
});

it('每種素材各有一格自己的圖示', () => {
  const all = bossIds.flatMap(boss => (['ore', 'core'] as const).map(kind => oreSpot(boss, kind)));
  expect(new Set(all).size).toBe(20);
});
