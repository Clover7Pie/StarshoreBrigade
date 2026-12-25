import { describe, expect, test } from 'vitest';
import { newCampaign } from '../../src/game/campaign/save';
import { overlap, placeBubble, pose, reach, tipOn } from '../../src/game/tutorial/aim';
import { basics, type Beat, extras, type Lesson, lessons } from '../../src/game/tutorial/lessons';
import { lessonMemory, rehearsal } from '../../src/game/tutorial/setup';
import { hintOf, type Sight, Tutor } from '../../src/game/tutorial/tutor';

/** 開場：輪到玩家、有牌可配、還沒選牌。 */
const open: Sight = { wave: 1, free: true, canPair: true, left: 2, best: [6, 8], pick: null, partner: null, outside: 12, skill: false, ward: false, needy: null, rescuing: false };
const picked: Sight = { ...open, pick: 6, partner: 8 };
const busy: Sight = { ...open, free: false, canPair: false, best: null };
const second: Sight = { ...open, left: 1, best: [1, 3], outside: 3 };
const stuck: Sight = { ...open, canPair: false, left: 0, best: null, outside: 2, ward: true };
const quiet: Sight = { ...second, outside: 0 };

const tutor = (...seen: Lesson[]) => {
  const saved: Lesson[] = [], it = new Tutor(seen, found => saved.push(...found));
  return { it, saved };
};
/** 打出一招：配對、連消幾段、播完。 */
const strike = (it: Tutor, chain: number, safe = false) => {
  it.note({ kind: 'pair' });
  const during: (Beat | null)[] = [it.look(busy, 100)];
  for (let hit = 2; hit <= chain; hit++) { it.note({ kind: 'merge' }); during.push(it.look(busy, 400)); }
  it.note({ kind: 'rest', chain, safe });
  return during;
};

describe('照著做', () => {
  test('一次只教一件：選牌、看連數、合攏連消、守住，做到才教下一件', () => {
    const { it, saved } = tutor();
    expect(it.look(open, 16)).toBe('pick');
    expect(it.look(open, 60_000)).toBe('pick');
    expect(it.look(picked, 16)).toBe('count');
    expect(saved).toEqual([]);
    expect(strike(it, 4)).toEqual([null, 'chain', 'chain', 'chain']);
    expect(saved).toEqual(['pick', 'count', 'chain']);
    // 連消那一句要留到讀得完。
    expect(it.look(second, 100)).toBe('chain');
    expect(it.look(second, 2000)).toBe('guard');
    expect(it.look({ ...second, pick: 1, partner: 3 }, 16)).toBe('guard');
    strike(it, 2, true);
    expect(it.look(quiet, 5000)).toBeNull();
    expect(saved).toEqual([...basics]);
  });
  test('放掉選起來的牌，回到選牌；選到配不了的牌不算選到', () => {
    const { it } = tutor();
    it.look(open);
    expect(it.look(picked)).toBe('count');
    expect(it.look(open)).toBe('pick');
    expect(it.look({ ...open, pick: 2 })).toBe('pick');
  });
  test('同時有好幾件可以教，先教基本的；換階比技能急，技能比守住急', () => {
    expect(tutor().it.look({ ...second, skill: true })).toBe('pick');
    expect(tutor('pick').it.look({ ...second, pick: 1, partner: 3, skill: true })).toBe('count');
    const { it } = tutor('pick', 'count', 'chain');
    it.note({ kind: 'evolve' });
    const both = { ...second, skill: true };
    expect(it.look(both)).toBe('evolve');
    expect(it.look(both, 5000)).toBe('charge');
    it.note({ kind: 'skill' });
    expect(it.look(both)).toBe('guard');
  });
  test('最好的一對還沒算出來時先不說話', () => expect(tutor().it.look({ ...open, best: null })).toBeNull());
});

describe('不照著做', () => {
  test('直接打出連消，前面的都不教了', () => {
    const { it, saved } = tutor();
    strike(it, 3);
    expect(saved).toEqual(['pick', 'count', 'chain']);
    expect(it.look(second, 2500)).toBe('guard');
  });
  test('一開場就守住，基本課全部跳過', () => {
    const { it, saved } = tutor();
    strike(it, 1, true);
    expect(saved).toEqual([...basics]);
    expect(it.look(quiet)).toBeNull();
  });
  test('只打 1 連：連消等真的發生才教，不硬說', () => {
    const { it, saved } = tutor();
    expect(strike(it, 1)).toEqual([null]);
    expect(saved).toEqual(['pick', 'count']);
    expect(it.look(second)).toBe('guard');
    expect(it.knows('chain')).toBe(false);
  });
  test('亂按也不會壞、不會重複記，教過的不再出現', () => {
    const { it, saved } = tutor(), sights = [open, picked, busy, second, stuck, quiet, { ...stuck, needy: 'me' as const }, { ...open, skill: true }, { ...busy, rescuing: true }];
    const deeds = [{ kind: 'wave' }, { kind: 'pair' }, { kind: 'merge' }, { kind: 'rest', chain: 1, safe: false }, { kind: 'rest', chain: 3, safe: true }, { kind: 'skill' }, { kind: 'ward' }, { kind: 'aid' }, { kind: 'evolve' }, { kind: 'end' }] as const;
    let dice = 7;
    const roll = (size: number) => (dice = dice * 48271 % 2147483647) % size;
    for (let turn = 0; turn < 4000; turn++) {
      if (roll(3)) it.note(deeds[roll(deeds.length)]!);
      const before = new Set(saved), beat = it.look(sights[roll(sights.length)]!, roll(900));
      // 連消那一句是發生之後才說的，其他的教過就不能再出現。
      if (beat && beat !== 'chain') expect(before.has(beat as Lesson)).toBe(false);
    }
    expect(new Set(saved).size).toBe(saved.length);
    expect(it.finished).toBe(true);
  });
  test('兩波都沒做到的基本課就不再唸', () => {
    const { it, saved } = tutor('pick', 'count', 'chain');
    for (let wave = 1; wave <= 2; wave++) { expect(it.look(second)).toBe('guard'); it.note({ kind: 'end' }); it.note({ kind: 'wave' }); }
    expect(saved).toEqual(['guard']);
    expect(it.look(second)).toBeNull();
  });
});

describe('第一次遇到才教', () => {
  test('充能滿、護符、援護、換階各出現一次', () => {
    const { it, saved } = tutor(...basics);
    expect(it.look(open)).toBeNull();
    expect(it.look({ ...open, skill: true })).toBe('charge');
    it.note({ kind: 'skill' });
    expect(it.look({ ...open, skill: true })).toBeNull();
    expect(it.look(stuck)).toBe('ward');
    it.note({ kind: 'ward' });
    expect(it.look(stuck)).toBeNull();
    expect(it.look({ ...busy, needy: 'homura' })).toBe('aid');
    expect(it.look({ ...busy, needy: 'homura', rescuing: true })).toBe('aid-cut');
    it.note({ kind: 'aid' });
    expect(it.look({ ...busy, needy: 'homura' })).toBeNull();
    it.note({ kind: 'evolve' });
    expect(it.look(busy)).toBeNull();
    expect(it.look(open)).toBe('evolve');
    expect(it.look(open, 5000)).toBeNull();
    expect(saved).toEqual([...extras.filter(lesson => lesson !== 'evolve'), 'evolve']);
  });
  test('自己要人幫優先於隊友；隊友不是焰華時換人說', () => {
    expect(tutor(...basics).it.look({ ...stuck, ward: false, needy: 'me' })).toBe('aid-me');
    expect(tutor(...basics).it.look({ ...busy, needy: 'other' })).toBe('aid-other');
  });
  test('用了也擋不住就不叫人用護符', () => expect(tutor(...basics).it.look({ ...stuck, outside: 4 })).toBeNull());
  test('說過卻沒做，這一波過了就算教過', () => {
    const { it, saved } = tutor(...basics);
    expect(it.look({ ...open, skill: true })).toBe('charge');
    it.note({ kind: 'end' });
    expect(saved).toEqual(['charge']);
    expect(it.look({ ...open, skill: true })).toBeNull();
  });
});

describe('換手與搶先操作', () => {
  test('連消演到一半換手，那一句就收掉，不擋住後面的課', () => {
    const { it, saved } = tutor('pick', 'count', 'guard');
    it.note({ kind: 'pair' }); it.note({ kind: 'merge' });
    expect(it.look(busy, 100)).toBe('chain');
    it.note({ kind: 'switch' });
    expect(it.look({ ...busy, needy: 'homura' }, 100)).toBe('aid');
    expect(saved).not.toContain('chain');
  });
  test('換階時手上已經選著牌，先不說，也不算教過；放掉之後才說', () => {
    const { it, saved } = tutor(...basics);
    it.note({ kind: 'evolve' });
    expect(it.look(picked, 16)).toBeNull();
    expect(it.look(picked, 16)).toBeNull();
    expect(saved).toEqual([]);
    expect(it.look(open, 16)).toBe('evolve');
  });
  test('換階那句看到了就能點掉；剛跳出來那一下不算，別句點了也不會跳過', () => {
    const { it, saved } = tutor(...basics);
    it.note({ kind: 'evolve' });
    expect(it.look(open)).toBe('evolve');
    it.tap();
    expect(it.look(open, 600)).toBe('evolve');
    it.tap();
    expect(it.look(open, 16)).toBeNull();
    expect(saved).toEqual(['evolve']);
    const first = tutor();
    expect(first.it.look(open)).toBe('pick');
    first.it.look(open, 600); first.it.tap();
    expect(first.it.look(open, 16)).toBe('pick');
  });
});

describe('存檔、略過與重看', () => {
  const memory = (change: Partial<{ hints: string[]; wins: number }> = {}) => {
    const fresh = newCampaign(), campaign = { save: { ...fresh, hints: change.hints ?? [], crab: { ...fresh.crab, wins: change.wins ?? 0 } }, writes: 0,
      update(edit: (save: typeof fresh) => { save: typeof fresh }) { campaign.save = edit(campaign.save).save; campaign.writes++; } };
    return campaign;
  };
  const start = (campaign: ReturnType<typeof memory>) => { const { seen, learned } = lessonMemory(campaign); return new Tutor(seen, learned); };

  test('新玩家從頭教；教過的寫進 hints，下一場不再出現，別人的提示不動', () => {
    const campaign = memory({ hints: ['別的提示'] }), it = start(campaign);
    expect(it.look(open)).toBe('pick');
    strike(it, 4);
    expect(campaign.save.hints).toEqual(['別的提示', ...(['pick', 'count', 'chain'] as const).map(hintOf)]);
    expect(start(campaign).look(open)).toBeNull();
    expect(start(campaign).look(second)).toBe('guard');
  });
  test('打贏過首領的舊玩家不重播基本課，沒遇過的還是會說一次', () => {
    const it = start(memory({ wins: 1 }));
    for (const sight of [open, picked, second]) expect(it.look(sight)).toBeNull();
    expect(it.look({ ...open, skill: true })).toBe('charge');
  });
  test('略過之後全部不再出現，下一場也一樣', () => {
    const campaign = memory(), it = start(campaign);
    it.look(open);
    it.skip();
    for (const next of [it, start(campaign)]) {
      next.note({ kind: 'merge' }); next.note({ kind: 'evolve' });
      for (const sight of [open, picked, second, stuck, { ...open, skill: true }, { ...stuck, needy: 'me' as const }]) expect(next.look(sight)).toBeNull();
    }
    expect(campaign.save.hints).toEqual(lessons.map(hintOf));
    expect(campaign.writes).toBe(1);
  });
  test('重看從頭教一遍，存檔不動', () => {
    const campaign = memory({ hints: lessons.map(hintOf), wins: 3 }), before = structuredClone(campaign.save), { seen, learned } = rehearsal(), it = new Tutor(seen, learned);
    expect(it.look(open)).toBe('pick');
    strike(it, 4, true);
    expect(campaign.save).toEqual(before);
  });
});

describe('手指和對話放哪裡', () => {
  const room = { x: 0, y: 0, w: 844, h: 390 }, card = { x: 415, y: 240, w: 50, h: 60 }, inside = (box: typeof card, { x, y }: { x: number; y: number }) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  test('要點的指尖落在目標裡面，只是指著的停在外面', () => {
    for (const angle of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const side = { x: Math.cos(angle * Math.PI / 4), y: Math.sin(angle * Math.PI / 4) };
      expect(inside(card, tipOn(card, side, 'tap'))).toBe(true);
      expect(inside(card, tipOn(card, side, 'point'))).toBe(false);
    }
  });
  test('手避開連數；差不多好就不換邊', () => {
    const link = { x: 420, y: 282, w: 40, h: 16, weight: 120 }, first = reach(card, 'tap', room, [link]);
    expect(first.side.y).toBeLessThanOrEqual(0);
    expect(reach(card, 'tap', room, [link], first.side).side).toEqual(first.side);
    expect(reach({ ...card, x: 794 }, 'tap', room, []).side.x).toBeLessThanOrEqual(0);
  });
  test('對話留在畫面裡，不壓到不能蓋的；「略過」更不能壓到按鈕', () => {
    const hand = { x: 100, y: 230, w: 550, h: 150, weight: 8 }, size = { w: 320, h: 50, button: 62 };
    const spot = placeBubble(size, { x: 440, y: 270 }, room, [hand]), box = { ...spot, w: size.w, h: size.h };
    expect(overlap(box, hand)).toBe(0);
    expect(overlap(box, room)).toBe(size.w * size.h);
    const button = { x: 560, y: 0, w: 284, h: 390, weight: 1 }, other = placeBubble(size, { x: 700, y: 100 }, room, [button]);
    expect(overlap({ x: other.x + size.w - size.button, y: other.y, w: size.button, h: size.h }, button)).toBe(0);
  });
  test('選兩張牌：先按第一張，再按第二張；減少動態時不動', () => {
    expect(pose('pair', 420, false)).toMatchObject({ press: 1, at: 0 });
    expect(pose('pair', 1330, false)).toMatchObject({ press: 1, at: 1 });
    expect(pose('double', 400, false).press).toBe(1);
    expect(pose('double', 820, false).press).toBe(1);
    for (const ms of [0, 300, 900, 2000]) expect(pose('pair', ms, true)).toEqual({ press: 1, at: 0, alpha: 1 });
  });
});
