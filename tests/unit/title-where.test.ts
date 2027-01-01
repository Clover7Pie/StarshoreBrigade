import { describe, expect, it } from 'vitest';
import { finalBoss, roadOrder } from '../../src/game/campaign/road';
import { restoreCampaign } from '../../src/game/campaign/save';
import { whereabouts } from '../../src/game/screens/title/where';

const beaten = (ids: readonly string[], pending: string[] = [], target = 'crab') => whereabouts(restoreCampaign({ version: 26, team: 2, maxTeam: 4, scene: 'port', target, pending,
  ...Object.fromEntries(ids.map(id => [id, { seen: true, wins: 1 }])) }));

describe('標題那行小字', () => {
  it('寫現在這一章和下一隻首領', () => {
    expect(beaten([])).toBe('第一章　潮甲巨蟹');
    expect(beaten(['crab'])).toBe('第一章　蒼岩玄龜');
    expect(beaten(roadOrder.filter(id => id !== finalBoss))).toBe('第三章　蝕日魔狼');
  });
  it('打贏魔狼但結局還沒演：照樣寫最後一戰，不先說自由討伐', () => {
    for (const pending of [['ending'], ['after:eclipse', 'ending']]) for (const target of ['crab', 'eclipse']) expect(beaten(roadOrder, pending, target)).toBe('第三章　蝕日魔狼');
  });
  it('結局看過了才寫自由討伐', () => {
    expect(beaten(roadOrder)).toBe('自由討伐');
  });
});
