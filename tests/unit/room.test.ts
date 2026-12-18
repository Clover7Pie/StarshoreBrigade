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

describe('顏色', () => {
  const join = (room: ReturnType<typeof open>, name: string, color?: number) =>
    apply(room, { type: 'join', profile: { name, color }, version: '0.0.1' });
  const colorOf = (room: ReturnType<typeof open>, name: string) => room.members.find(m => m.name === name)?.color;

  it('進房者要的顏色已被選走，就改拿第一個沒人用的顏色', () => {
    const room = open();
    room.members[0].color = 0;
    join(room, '甲', 0);
    join(room, '乙', 1);
    join(room, '丙', 1);
    expect(['房主', '甲', '乙', '丙'].map(name => colorOf(room, name))).toEqual([0, 1, 2, 3]);
  });

  it('沒指定顏色時也會拿到沒人用的顏色', () => {
    const room = open();
    join(room, '甲');
    expect(new Set(room.members.map(member => member.color)).size).toBe(2);
  });

  it('可以改選沒人用的顏色，已被他人選走的不行', () => {
    const room = open();
    join(room, '甲', 5);
    const [host, guest] = room.members;
    expect(apply(room, { type: 'color', id: host.id, color: 5 })).toMatchObject({ ok: false, reason: 'color' });
    expect(apply(room, { type: 'color', id: host.id, color: 11 }).ok).toBe(true);
    expect(host.color).toBe(11);
    // 對方離開後，那個顏色又能選。
    apply(room, { type: 'leave', id: guest.id });
    expect(apply(room, { type: 'color', id: host.id, color: 5 }).ok).toBe(true);
  });

  it('不存在的顏色或不在房內的人都被拒絕', () => {
    const room = open();
    expect(apply(room, { type: 'color', id: room.host, color: 12 })).toMatchObject({ ok: false, reason: 'color' });
    expect(apply(room, { type: 'color', id: room.host, color: 1.5 })).toMatchObject({ ok: false, reason: 'color' });
    expect(apply(room, { type: 'color', id: 99, color: 3 })).toMatchObject({ ok: false, reason: 'unknown' });
  });

  it('選自己現在的顏色不算衝突', () => {
    const room = open();
    const color = room.members[0].color;
    expect(apply(room, { type: 'color', id: room.host, color }).ok).toBe(true);
  });
});

describe('改 ID', () => {
  it('改名後成員列表立即使用新名字，並依 16 字元寬度限制', () => {
    const room = open();
    expect(apply(room, { type: 'rename', id: room.host, name: '  新名字  ' }).ok).toBe(true);
    expect(names(room)).toEqual(['新名字']);
    apply(room, { type: 'rename', id: room.host, name: '小'.repeat(12) });
    expect(names(room)).toEqual(['小'.repeat(8)]);
  });

  it('空白名字被拒絕，原名字保留', () => {
    const room = open();
    expect(apply(room, { type: 'rename', id: room.host, name: '   ' })).toMatchObject({ ok: false, reason: 'name' });
    expect(names(room)).toEqual(['房主']);
  });

  it('進房時過長的名字也會被截斷，空白名字改用預設名', () => {
    const room = open();
    apply(room, { type: 'join', profile: { name: 'x'.repeat(40) }, version: '0.0.1' });
    apply(room, { type: 'join', profile: { name: '  ' }, version: '0.0.1' });
    expect(names(room)).toEqual(['房主', 'x'.repeat(16), '冒險者']);
  });
});
