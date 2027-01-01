import { describe, expect, it } from 'vitest';
import { newCampaign, type CampaignSave } from '../../src/game/campaign/save';
import { accessOf, firstBoss, freshPassives, memories, passivesTold, type Tale } from '../../src/game/screens/codex/data';
import { fieldAtDoor, fieldOf } from '../../src/game/screens/codex/place';
import { noteEnding } from '../../src/game/story/skipped';

const tales: Tale[] = ['after:crab', 'before:crab', 'prologue', 'join:yukino', 'ending']
  .map(event => ({ id: event.replace(':', '-'), title: event, event, recap: '' }));
function save(records: Partial<Record<'crab' | 'stone', { seen: boolean; wins: number }>> = {}, more: Partial<CampaignSave> = {}): CampaignSave {
  const base = newCampaign();
  return { ...base, ...more, crab: { ...base.crab, ...records.crab }, stone: { ...base.stone, ...records.stone } };
}
const open = (list: ReturnType<typeof memories>) => list.filter(item => item.unlocked).map(item => item.event);

describe('圖鑑館', () => {
  it('遇過看基本，打贏看全部', () => {
    const now = save({ crab: { seen: true, wins: 1 }, stone: { seen: true, wins: 0 } });
    expect([accessOf(now, 'crab'), accessOf(now, 'stone'), accessOf(now, 'dragon')]).toEqual(['complete', 'basic', 'unknown']);
    expect(firstBoss(now)).toBe('stone');
    expect(firstBoss(save())).toBe('crab');
  });

  it('首領站在自己的戰場；還沒遇過的不透露牠的戰場', () => {
    const now = save({ crab: { seen: true, wins: 1 }, stone: { seen: true, wins: 0 } });
    expect([fieldOf(now, 'crab'), fieldOf(now, 'stone'), fieldOf(now, 'dragon')]).toEqual(['reef', 'stone', null]);
    expect(fieldAtDoor(now)).toBe('stone');
    expect(fieldAtDoor(save())).toBe('reef');
  });

  it('第三勝的被動通知一次，知道了就不再說', () => {
    expect(freshPassives(save({ crab: { seen: true, wins: 2 } }))).toEqual([]);
    const now = save({ crab: { seen: true, wins: 3 } });
    expect(freshPassives(now)).toEqual(['crab']);
    expect(freshPassives(passivesTold(now, ['crab']))).toEqual([]);
  });

  it('劇情照故事順序排，打到哪解到哪', () => {
    expect(memories(save(), tales).map(item => item.event)).toEqual(['prologue', 'before:crab', 'after:crab', 'join:yukino', 'ending']);
    expect(open(memories(save(), tales))).toEqual(['prologue']);
    expect(open(memories(save({ crab: { seen: true, wins: 0 } }), tales))).toEqual(['prologue', 'before:crab']);
    const won = save({ crab: { seen: true, wins: 1 } }, { partners: ['chidori', 'homura', 'yukino'] });
    expect(open(memories(won, tales))).toEqual(['prologue', 'before:crab', 'after:crab', 'join:yukino']);
  });

  it('略過沒看過的段落會標記，看完就拿掉；看過的段落重播按略過不標', () => {
    const state = (now: CampaignSave) => memories(now, tales)[0]!.state;
    const start = save();
    expect(state(start)).toBe('unseen');
    const skipped = noteEnding({ ...start, story: ['prologue'] }, 'prologue', 'skipped', false);
    expect(state(skipped)).toBe('skipped');
    expect(state(noteEnding(skipped, 'prologue', 'read', true))).toBe('seen');
    expect(state(noteEnding({ ...start, story: ['prologue'] }, 'prologue', 'skipped', true))).toBe('seen');
    expect(noteEnding(start, 'prologue', 'left', false)).toBe(start);
  });
});
