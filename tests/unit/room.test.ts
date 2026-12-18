import { describe, expect, it } from 'vitest';
import { apply, createRoom } from '../../src/online/room';

const open = (capacity = 4, version = '0.0.1') =>
  createRoom({ code: 'ROOM', name: '星岸房', host: { name: '房主' }, capacity, version });
const names = (room: ReturnType<typeof open>) => room.members.map(member => member.name);

describe('房間成員順序', () => {
  it('建房後房主在最上面，加入者依進房順序往下排', () => {
    const room = open();
    expect(names(room)).toEqual(['房主']);
    expect(apply(room, { type: 'join', profile: { name: '甲' }, version: '0.0.1' }).ok).toBe(true);
    expect(apply(room, { type: 'join', profile: { name: '乙' }, version: '0.0.1' }).ok).toBe(true);
    expect(names(room)).toEqual(['房主', '甲', '乙']);
    expect(room.host).toBe(room.members[0].id);
  });
});

describe('版本不同', () => {
  it('訪客版本較舊，請訪客更新', () => {
    const room = open(4, '0.1.0');
    const result = apply(room, { type: 'join', profile: { name: '甲' }, version: '0.0.9' });
    expect(result).toMatchObject({
      ok: false, reason: 'version', message: '版本不同。房主 v0.1.0，訪客 v0.0.9。請訪客更新遊戲。',
    });
    expect(names(room)).toEqual(['房主']);
  });

  it('訪客版本較新，請房主更新', () => {
    const room = open(4, '0.0.1');
    const result = apply(room, { type: 'join', profile: { name: '甲' }, version: '0.0.10' });
    expect(result).toMatchObject({
      ok: false, reason: 'version', message: '版本不同。房主 v0.0.1，訪客 v0.0.10。請房主更新遊戲。',
    });
  });

  it('版本寫法無法判讀時，請訪客更新，不能因此進房', () => {
    const room = open(4, '0.0.1');
    const result = apply(room, { type: 'join', profile: { name: '甲' }, version: 'abc' });
    expect(result).toMatchObject({ ok: false, reason: 'version', message: expect.stringContaining('請訪客更新') });
  });

  it('版本不同優先於滿員，讓對方知道先更新', () => {
    const room = open(2, '0.0.1');
    apply(room, { type: 'join', profile: { name: '甲' }, version: '0.0.1' });
    const result = apply(room, { type: 'join', profile: { name: '乙' }, version: '0.0.2' });
    expect(result).toMatchObject({ ok: false, reason: 'version' });
  });
});

describe('離開與斷線', () => {
  const guests = () => {
    const room = open(3);
    const ids = ['甲', '乙'].map(name => {
      const result = apply(room, { type: 'join', profile: { name }, version: '0.0.1' });
      if (!result.ok) throw Error(result.message);
      return result.id;
    });
    return { room, ids };
  };

  it('中間的成員離開後，其餘依原順序遞補，沒有空位', () => {
    const { room, ids } = guests();
    expect(apply(room, { type: 'leave', id: ids[0] }).ok).toBe(true);
    expect(names(room)).toEqual(['房主', '乙']);
  });

  it('離開與斷線的結果完全相同', () => {
    const left = guests(), dropped = guests();
    apply(left.room, { type: 'leave', id: left.ids[0] });
    apply(dropped.room, { type: 'disconnect', id: dropped.ids[0] });
    expect(dropped.room).toEqual(left.room);
  });

  it('釋出的座位可以讓新的人加入，且身分編號不重複使用', () => {
    const { room, ids } = guests();
    apply(room, { type: 'leave', id: ids[0] });
    const result = apply(room, { type: 'join', profile: { name: '丙' }, version: '0.0.1' });
    expect(result.ok).toBe(true);
    expect(names(room)).toEqual(['房主', '乙', '丙']);
    expect(new Set(room.members.map(member => member.id)).size).toBe(3);
    expect(room.members.map(member => member.id)).not.toContain(ids[0]);
  });

  it('不在房裡的人離開，不改變房間', () => {
    const { room } = guests();
    const before = structuredClone(room);
    expect(apply(room, { type: 'leave', id: 999 })).toMatchObject({ ok: false, reason: 'unknown' });
    expect(room).toEqual(before);
  });

  it('房主離開時房間關閉，之後不能再加入', () => {
    const { room } = guests();
    expect(apply(room, { type: 'disconnect', id: room.host }).ok).toBe(true);
    expect(room.closed).toBe(true);
    expect(apply(room, { type: 'join', profile: { name: '丙' }, version: '0.0.1' }))
      .toMatchObject({ ok: false, reason: 'closed' });
  });
});

describe('人數上限', () => {
  it('滿員後新加入被拒絕，成員不變', () => {
    const room = open(2);
    expect(apply(room, { type: 'join', profile: { name: '甲' }, version: '0.0.1' }).ok).toBe(true);
    const result = apply(room, { type: 'join', profile: { name: '乙' }, version: '0.0.1' });
    expect(result).toMatchObject({ ok: false, reason: 'full' });
    expect(names(room)).toEqual(['房主', '甲']);
  });

  it.each([1, 5, 2.5, Number.NaN])('上限 %s 不在 2 到 4 人內，不能建房', capacity => {
    expect(() => open(capacity)).toThrow(RangeError);
  });

  it.each([2, 3, 4])('上限 %i 人可以建房', capacity => {
    expect(open(capacity).capacity).toBe(capacity);
  });
});
