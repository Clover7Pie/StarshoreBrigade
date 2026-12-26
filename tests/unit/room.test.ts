import { describe, expect, it } from 'vitest';
import { bossIds } from '../../src/hunt/roster';
import { newCampaign } from '../../src/game/campaign/save';
import { kitOf } from '../../src/game/online/kit';
import { knownBoss, knownBosses, knownLoadout, knownRoom } from '../../src/online/guard';
import { apply, createRoom, heirs, lockedFor, paused, view } from '../../src/online/room';
import { gameVersion, legacyVersion, onlineVersion } from '../../src/online/version';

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

describe('密碼', () => {
  const locked = (password = 'ab12') =>
    createRoom({ code: 'R', name: '密房', host: { name: '房主' }, capacity: 4, version: '0.0.1', password });
  const knock = (room: ReturnType<typeof locked>, password: string | undefined, from = 'p1', now = 0, name = '甲') =>
    apply(room, { type: 'join', profile: { name }, version: '0.0.1', password, from, now });

  it('留空是公開房：不需要密碼，也沒有錯誤次數限制', () => {
    const room = open();
    expect(room.password).toBe('');
    expect(knock(room as never, undefined).ok).toBe(true);
    expect(knock(room as never, '亂打的', 'p2').ok).toBe(true);
  });

  it('密碼只允許 4 位英文與數字，格式不符不能建房', () => {
    for (const bad of ['abc', 'abcde', 'ab 1', 'ab-1', '密碼ab', 'ａｂ１２']) {
      expect(() => locked(bad), bad).toThrow(RangeError);
    }
    for (const good of ['ab12', 'ABCD', '0000', 'aB3z']) expect(() => locked(good), good).not.toThrow();
  });

  it('正確密碼才能進房，大小寫要一致', () => {
    const room = locked();
    expect(knock(room, undefined)).toMatchObject({ ok: false, reason: 'password' });
    expect(knock(room, 'AB12')).toMatchObject({ ok: false, reason: 'password' });
    expect(names(room)).toEqual(['房主']);
    expect(knock(room, 'ab12').ok).toBe(true);
    expect(names(room)).toEqual(['房主', '甲']);
  });

  it('密碼錯誤時說明還剩幾次機會', () => {
    const room = locked();
    expect(knock(room, 'xxxx')).toMatchObject({ ok: false, message: '密碼錯誤，還有 4 次機會。' });
    expect(knock(room, 'xxxx')).toMatchObject({ message: '密碼錯誤，還有 3 次機會。' });
  });

  it('同一個連線者連錯 5 次，被拒絕 60 秒，期間輸入正確密碼也不行，過後恢復', () => {
    const room = locked();
    for (let i = 0; i < 4; i++) knock(room, 'xxxx', 'p1', i * 1000);
    expect(knock(room, 'xxxx', 'p1', 4000)).toMatchObject({ ok: false, reason: 'locked', message: '密碼連錯 5 次，請 60 秒後再試。' });
    expect(knock(room, 'ab12', 'p1', 5000)).toMatchObject({ ok: false, reason: 'locked', message: '密碼錯誤次數過多，請 59 秒後再試。' });
    expect(knock(room, 'ab12', 'p1', 63_999)).toMatchObject({ ok: false, reason: 'locked' });
    expect(knock(room, 'ab12', 'p1', 64_000).ok).toBe(true);
  });

  it('被擋期間的嘗試不會延長懲罰，過後次數重新計算', () => {
    const room = locked();
    for (let i = 0; i < 5; i++) knock(room, 'xxxx', 'p1', 0);
    knock(room, 'xxxx', 'p1', 50_000);
    expect(knock(room, 'xxxx', 'p1', 60_000)).toMatchObject({ reason: 'password', message: '密碼錯誤，還有 4 次機會。' });
  });

  it('別的連線者不受影響，輸入正確密碼會清掉錯誤次數', () => {
    const room = locked();
    for (let i = 0; i < 5; i++) knock(room, 'xxxx', 'p1');
    expect(knock(room, 'ab12', 'p2', 1000, '乙').ok).toBe(true);
    for (let i = 0; i < 4; i++) knock(room, 'xxxx', 'p3');
    expect(knock(room, 'ab12', 'p3', 0, '丙').ok).toBe(true);
    apply(room, { type: 'leave', id: room.members[2].id });
    expect(knock(room, 'xxxx', 'p3', 0, '丁')).toMatchObject({ message: '密碼錯誤，還有 4 次機會。' });
  });

  it('版本不同的人被擋下時，不消耗密碼嘗試次數，也不洩漏密碼是否正確', () => {
    const room = locked();
    const result = apply(room, { type: 'join', profile: { name: '甲' }, version: '9.9.9', password: 'xxxx', from: 'p1', now: 0 });
    expect(result).toMatchObject({ reason: 'version' });
    expect(knock(room, 'xxxx')).toMatchObject({ message: '密碼錯誤，還有 4 次機會。' });
  });

  it('公開給成員看的狀態不含任何人的錯誤次數', () => {
    const room = locked();
    knock(room, 'xxxx', 'secret-client');
    expect(JSON.stringify(view(room))).not.toContain('secret-client');
    expect(view(room).password).toBe('ab12');
  });

  it('錯誤紀錄過期後會被清掉，不會無限增長', () => {
    const room = locked();
    for (let i = 0; i < 200; i++) knock(room, 'xxxx', 'client-' + i, 0);
    knock(room, 'xxxx', 'late', 10 * 60_000);
    expect(Object.keys(room.attempts).length).toBeLessThan(5);
  });
});

describe('連線者代號是訪客自己寫的', () => {
  it('用 __proto__ 或內建欄位名稱當代號，一樣會被計次與鎖定，也不會污染物件原型', () => {
    for (const from of ['__proto__', 'constructor', 'at', 'fails']) {
      const room = createRoom({ code: 'R', name: '密房', host: { name: '房主' }, capacity: 4, version: '0.0.1', password: 'ab12' });
      const knock = () => apply(room, { type: 'join', profile: { name: '甲' }, version: '0.0.1', password: 'xxxx', from, now: 0 });
      for (let i = 0; i < 4; i++) expect(knock(), from).toMatchObject({ reason: 'password' });
      expect(knock(), from).toMatchObject({ reason: 'locked' });
    }
    expect(({} as Record<string, unknown>).fails).toBeUndefined();
  });
});

describe('準備與倒數', () => {
  const join = (room: ReturnType<typeof open>, name: string) =>
    apply(room, { type: 'join', profile: { name }, version: '0.0.1' });
  const duo = () => {
    const room = open();
    join(room, '甲');
    return { room, a: room.members[0].id, b: room.members[1].id };
  };
  const ready = (room: ReturnType<typeof open>, id: number) => apply(room, { type: 'ready', id });
  const flags = (room: ReturnType<typeof open>) => room.members.map(m => m.ready);

  it('剛進房大家都沒準備，房間在等待狀態', () => {
    const { room } = duo();
    expect(flags(room)).toEqual([false, false]);
    expect(room.phase).toBe('room');
    expect(room.count).toBe(0);
  });

  it('還有人沒準備時不倒數，全員準備後從 3 開始倒數', () => {
    const { room, a, b } = duo();
    ready(room, a);
    expect(room.phase).toBe('room');
    ready(room, b);
    expect(room.phase).toBe('countdown');
    expect(room.count).toBe(3);
  });

  it('每次計時減 1，倒數到底後房間狀態變成開始', () => {
    const { room, a, b } = duo();
    ready(room, a); ready(room, b);
    const seen = [];
    while (room.phase === 'countdown') {
      apply(room, { type: 'tick' });
      seen.push(room.count);
    }
    expect(seen).toEqual([2, 1, 0]);
    expect(room.phase).toBe('started');
  });

  it('倒數結束時房主帶的種子記進房間，所有人看得到；開始前沒有種子', () => {
    const { room, a, b } = duo();
    ready(room, a); ready(room, b);
    expect(view(room).seed).toBe(0);
    apply(room, { type: 'tick', seed: 2468 });
    apply(room, { type: 'tick', seed: 9999 });
    expect(view(room).seed).toBe(0);
    apply(room, { type: 'tick', seed: 13579 });
    expect(room.phase).toBe('started');
    expect(view(room).seed).toBe(13579);
  });

  it('沒有帶種子或種子不合法時，仍給一個固定的非零種子，開局不會失敗', () => {
    const { room, a, b } = duo();
    ready(room, a); ready(room, b);
    for (let i = 0; i < 3; i++) apply(room, { type: 'tick' });
    expect(room.phase).toBe('started');
    expect(room.seed).toBeGreaterThan(0);
  });

  it('討伐結束後房主帶大家回房間：準備清除，成員、顏色、配裝、密碼與委託保留，可以重選委託再開始', () => {
    const { room, a, b } = duo();
    apply(room, { type: 'target', id: room.host, boss: 'crab' });
    const before = JSON.stringify(room.members.map(m => ({ ...m, ready: false })));
    ready(room, a); ready(room, b);
    while (room.phase === 'countdown') apply(room, { type: 'tick', seed: 77 });
    expect(room.phase).toBe('started');
    apply(room, { type: 'chat', id: b, text: '戰鬥中的話' });
    expect(apply(room, { type: 'finish', id: room.host })).toMatchObject({ ok: true });
    expect(room.phase).toBe('room');
    expect(room.count).toBe(0);
    expect(room.seed).toBe(0);
    expect(room.target).toBe('crab');
    expect(JSON.stringify(room.members)).toBe(before);
    expect(room.chat.map(line => line.text)).toContain('戰鬥中的話');
    expect(apply(room, { type: 'target', id: room.host, boss: 'spider' })).toMatchObject({ ok: true });
    expect(room.target).toBe('spider');
    ready(room, a); ready(room, b);
    expect(room.phase).toBe('countdown');
  });

  it('只有房主能結束戰鬥，而且必須是戰鬥進行中', () => {
    const { room, a, b } = duo();
    expect(apply(room, { type: 'finish', id: room.host })).toMatchObject({ ok: false, reason: 'busy' });
    ready(room, a); ready(room, b);
    while (room.phase === 'countdown') apply(room, { type: 'tick' });
    expect(apply(room, { type: 'finish', id: b })).toMatchObject({ ok: false, reason: 'host' });
    expect(apply(room, { type: 'finish', id: 999 })).toMatchObject({ ok: false, reason: 'unknown' });
    expect(room.phase).toBe('started');
  });

  it('不在倒數時，計時沒有作用', () => {
    const { room } = duo();
    apply(room, { type: 'tick' });
    expect(room.phase).toBe('room');
  });

  it('倒數中有人取消準備，倒數停止，其他人保持準備', () => {
    const { room, a, b } = duo();
    ready(room, a); ready(room, b);
    apply(room, { type: 'tick' });
    expect(apply(room, { type: 'unready', id: b }).ok).toBe(true);
    expect(room.phase).toBe('room');
    expect(room.count).toBe(0);
    expect(flags(room)).toEqual([true, false]);
    // 重新準備就重新從 3 開始。
    ready(room, b);
    expect(room.count).toBe(3);
  });

  it('倒數中新玩家不能加入，改名與改色無效，已開始的房間也不收人', () => {
    const { room, a, b } = duo();
    ready(room, a); ready(room, b);
    expect(join(room, '乙')).toMatchObject({ ok: false, reason: 'countdown' });
    expect(apply(room, { type: 'rename', id: a, name: '新名' })).toMatchObject({ ok: false, reason: 'busy' });
    expect(apply(room, { type: 'color', id: a, color: 9 })).toMatchObject({ ok: false, reason: 'busy' });
    expect(names(room)).toEqual(['房主', '甲']);
    while (room.phase === 'countdown') apply(room, { type: 'tick' });
    expect(join(room, '乙')).toMatchObject({ ok: false, reason: 'started' });
  });

  it('有人離開或斷線時，所有人的準備都被清除，倒數停止', () => {
    for (const type of ['leave', 'disconnect'] as const) {
      const { room, a, b } = duo();
      join(room, '乙');
      ready(room, a); ready(room, b);
      expect(apply(room, { type, id: room.members[2].id }).ok).toBe(true);
      expect(flags(room)).toEqual([false, false]);
      expect(room.phase).toBe('room');
      // 倒數中離開也一樣。
      const second = duo();
      ready(second.room, second.a); ready(second.room, second.b);
      expect(second.room.phase).toBe('countdown');
      apply(second.room, { type, id: second.b });
      expect(second.room.phase).toBe('room');
      expect(flags(second.room)).toEqual([false]);
    }
  });

  it('一位真人就能開始，沒有電腦席位', () => {
    const room = open();
    ready(room, room.host);
    expect(room.phase).toBe('countdown');
    while (room.phase === 'countdown') apply(room, { type: 'tick' });
    expect(room.phase).toBe('started');
    expect(names(room)).toEqual(['房主']);
  });

  it('重複按準備或取消沒準備的人，不會出錯也不會改變狀態', () => {
    const { room, a } = duo();
    expect(apply(room, { type: 'unready', id: a }).ok).toBe(true);
    ready(room, a); ready(room, a);
    expect(flags(room)).toEqual([true, false]);
    expect(ready(room, 99)).toMatchObject({ ok: false, reason: 'unknown' });
  });

  it('倒數開始後，沒準備的新成員無法影響已開始的局面（開始後準備指令無效）', () => {
    const { room, a, b } = duo();
    ready(room, a); ready(room, b);
    while (room.phase === 'countdown') apply(room, { type: 'tick' });
    expect(apply(room, { type: 'unready', id: a })).toMatchObject({ ok: false, reason: 'started' });
    expect(room.phase).toBe('started');
  });
});

describe('配裝與委託', () => {
  const kit = (hero: string, weapon = 'basic', passive: string | null = null) => ({ hero, weapon, passive });
  const room3 = () => {
    const room = createRoom({
      code: 'R', name: '房', host: { name: '房主', loadout: kit('homura') }, capacity: 4, version: '0.0.1', target: 'crab',
    });
    apply(room, { type: 'join', profile: { name: '甲', loadout: kit('yukino', 'crab', 'dragon') }, version: '0.0.1' });
    return room;
  };

  it('進房時帶入自己的配裝，其他人立即看得到', () => {
    const room = room3();
    expect(room.members.map(m => m.loadout)).toEqual([kit('homura'), kit('yukino', 'crab', 'dragon')]);
    expect(room.target).toBe('crab');
  });

  it('沒帶配裝或格式不對時，用空的配裝，不會讓房間壞掉', () => {
    const room = room3();
    apply(room, { type: 'join', profile: { name: '乙' }, version: '0.0.1' });
    apply(room, { type: 'join', profile: { name: '丙', loadout: kit('<b>', 'x y', '很長'.repeat(40)) }, version: '0.0.1' });
    expect(room.members[2].loadout).toEqual(kit('', '', null));
    expect(room.members[3].loadout).toEqual(kit('', '', null));
  });

  it('兩位成員選同一位英雄時都被接受', () => {
    const room = room3();
    const [a, b] = room.members;
    expect(apply(room, { type: 'loadout', id: b.id, loadout: kit('homura', 'lava') }).ok).toBe(true);
    expect(a.loadout.hero).toBe('homura');
    expect(b.loadout).toEqual(kit('homura', 'lava', null));
  });

  it('只能改自己的配裝；準備中、倒數中與開始後都不能改', () => {
    const room = room3();
    const [a, b] = room.members;
    apply(room, { type: 'ready', id: b.id });
    expect(apply(room, { type: 'loadout', id: b.id, loadout: kit('chidori') })).toMatchObject({ ok: false, reason: 'busy' });
    apply(room, { type: 'unready', id: b.id });
    expect(apply(room, { type: 'loadout', id: b.id, loadout: kit('chidori') }).ok).toBe(true);
    expect(a.loadout.hero).toBe('homura');
    apply(room, { type: 'ready', id: a.id });
    apply(room, { type: 'ready', id: b.id });
    expect(apply(room, { type: 'loadout', id: a.id, loadout: kit('yozuki') })).toMatchObject({ ok: false, reason: 'busy' });
  });

  it('配裝格式不符被拒絕，不在房內的人回報不存在', () => {
    const room = room3();
    expect(apply(room, { type: 'loadout', id: room.host, loadout: kit('a b') })).toMatchObject({ ok: false, reason: 'loadout' });
    expect(apply(room, { type: 'loadout', id: 99, loadout: kit('homura') })).toMatchObject({ ok: false, reason: 'unknown' });
  });

  it('只有房主能換委託，換委託會讓所有人回到未準備', () => {
    const room = room3();
    const [a, b] = room.members;
    expect(apply(room, { type: 'target', id: b.id, boss: 'dragon' })).toMatchObject({ ok: false, reason: 'host' });
    expect(room.target).toBe('crab');
    apply(room, { type: 'ready', id: b.id });
    expect(apply(room, { type: 'target', id: a.id, boss: 'dragon' }).ok).toBe(true);
    expect(room.target).toBe('dragon');
    expect(room.members.map(m => m.ready)).toEqual([false, false]);
  });

  it('選同一個委託不會清掉大家的準備；格式不符或倒數中不能換', () => {
    const room = room3();
    const [a, b] = room.members;
    apply(room, { type: 'ready', id: b.id });
    apply(room, { type: 'target', id: a.id, boss: 'crab' });
    expect(b.ready).toBe(true);
    expect(apply(room, { type: 'target', id: a.id, boss: '' })).toMatchObject({ ok: false, reason: 'target' });
    apply(room, { type: 'ready', id: a.id });
    expect(room.phase).toBe('countdown');
    expect(apply(room, { type: 'target', id: a.id, boss: 'dragon' })).toMatchObject({ ok: false, reason: 'busy' });
  });
});

describe('聊天室', () => {
  const duo = () => {
    const room = open();
    apply(room, { type: 'join', profile: { name: '甲', color: 4 }, version: '0.0.1' });
    return { room, a: room.members[0], b: room.members[1] };
  };
  const say = (room: ReturnType<typeof open>, id: number, text: string) => apply(room, { type: 'chat', id, text });

  it('訊息帶著發話者的 ID 與顏色，依送出順序排列', () => {
    const { room, a, b } = duo();
    say(room, a.id, '大家好');
    say(room, b.id, '來了');
    expect(room.chat).toEqual([
      { from: a.id, name: '房主', color: a.color, text: '大家好' },
      { from: b.id, name: '甲', color: 4, text: '來了' },
    ]);
  });

  it('每則最長 100 字元，全形算 2、半形算 1', () => {
    const { room, a } = duo();
    say(room, a.id, 'a'.repeat(150));
    say(room, a.id, '小'.repeat(80));
    expect(room.chat.map(line => line.text)).toEqual(['a'.repeat(100), '小'.repeat(50)]);
  });

  it('空白或只有看不見字元的訊息被拒絕，不在房內的人也不能發話', () => {
    const { room, a } = duo();
    expect(say(room, a.id, '  \u200b ')).toMatchObject({ ok: false, reason: 'chat' });
    expect(say(room, 99, '嗨')).toMatchObject({ ok: false, reason: 'unknown' });
    expect(room.chat).toEqual([]);
  });

  it('整個房間最多留 50 則，滿了從最舊的開始刪', () => {
    const { room, a } = duo();
    for (let i = 1; i <= 51; i++) say(room, a.id, '訊息' + i);
    expect(room.chat).toHaveLength(50);
    expect(room.chat[0].text).toBe('訊息2');
    expect(room.chat.at(-1)!.text).toBe('訊息51');
  });

  it('發話者改名或改色後，舊訊息的名字與顏色一起更新', () => {
    const { room, a, b } = duo();
    say(room, b.id, '第一句');
    say(room, a.id, '房主的話');
    say(room, b.id, '第二句');
    apply(room, { type: 'rename', id: b.id, name: '新名字' });
    apply(room, { type: 'color', id: b.id, color: 9 });
    expect(room.chat.map(line => [line.name, line.color])).toEqual([['新名字', 9], ['房主', a.color], ['新名字', 9]]);
  });

  it('離開的人留下的訊息保留最後的名字', () => {
    const { room, b } = duo();
    say(room, b.id, '再見');
    apply(room, { type: 'leave', id: b.id });
    expect(room.chat).toEqual([{ from: b.id, name: '甲', color: 4, text: '再見' }]);
  });

  it('倒數中與開始後仍可聊天；後加入的人從房間狀態就看得到已保留的訊息', () => {
    const { room, a, b } = duo();
    say(room, a.id, '先說');
    apply(room, { type: 'ready', id: a.id });
    apply(room, { type: 'ready', id: b.id });
    expect(say(room, a.id, '倒數中').ok).toBe(true);
    while (room.phase === 'countdown') apply(room, { type: 'tick' });
    expect(say(room, b.id, '開始了').ok).toBe(true);
    expect(view(room).chat.map(line => line.text)).toEqual(['先說', '倒數中', '開始了']);
  });
});

describe('戰鬥中斷線與憑證重連', () => {
  const started = (guests = 2) => {
    const room = open();
    const ids = [room.host];
    for (let i = 0; i < guests - 1; i++) {
      const result = apply(room, { type: 'join', profile: { name: '甲' + i }, version: '0.0.1', credential: 'secret-' + i });
      if (result.ok) ids.push(result.id);
    }
    for (const id of ids) apply(room, { type: 'ready', id });
    while (room.phase === 'countdown') apply(room, { type: 'tick', seed: 5 });
    return { room, host: ids[0], guests: ids.slice(1) };
  };

  it('戰鬥中訪客斷線，席位保留並暫停戰鬥，憑證不出現在廣播給大家的狀態裡', () => {
    const { room, guests } = started(3);
    expect(paused(room)).toBe(false);
    expect(apply(room, { type: 'disconnect', id: guests[0] })).toMatchObject({ ok: true });
    expect(room.members.map(m => m.away)).toEqual([false, true, false]);
    expect(room.phase).toBe('started');
    expect(paused(room)).toBe(true);
    expect(JSON.stringify(view(room))).not.toContain('secret-');
    expect(Object.values(room.credentials)).toContain('secret-0');
  });

  it('原玩家用憑證回來，免密碼；補齊後先倒數 3、2、1 才恢復', () => {
    const { room, guests } = started(2);
    room.password = 'AB12';
    apply(room, { type: 'disconnect', id: guests[0] });
    expect(apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.1' })).toMatchObject({ ok: true, id: guests[0] });
    expect(room.members.some(m => m.away)).toBe(false);
    expect(room.resume).toBe(3);
    expect(paused(room)).toBe(true);
    for (const left of [2, 1, 0]) {
      apply(room, { type: 'tick' });
      expect(room.resume).toBe(left);
    }
    expect(paused(room)).toBe(false);
    expect(room.phase).toBe('started');
  });

  it('還有別的席位沒回來時不倒數；恢復倒數中又有人斷線，倒數取消', () => {
    const { room, guests } = started(3);
    apply(room, { type: 'disconnect', id: guests[0] });
    apply(room, { type: 'disconnect', id: guests[1] });
    apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.1' });
    expect(room.resume).toBe(0);
    expect(paused(room)).toBe(true);
    apply(room, { type: 'rejoin', credential: 'secret-1', version: '0.0.1' });
    expect(room.resume).toBe(3);
    apply(room, { type: 'disconnect', id: guests[0] });
    expect(room.resume).toBe(0);
    apply(room, { type: 'tick' });
    expect(room.resume).toBe(0);
    expect(paused(room)).toBe(true);
  });

  it('憑證錯誤、不是戰鬥中、席位已釋出都不能重連', () => {
    const { room, guests } = started(2);
    apply(room, { type: 'disconnect', id: guests[0] });
    expect(apply(room, { type: 'rejoin', credential: 'wrong', version: '0.0.1' })).toMatchObject({ ok: false, reason: 'credential' });
    expect(apply(room, { type: 'rejoin', credential: '', version: '0.0.1' })).toMatchObject({ ok: false, reason: 'credential' });
    expect(apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.2' })).toMatchObject({ ok: false, reason: 'version' });
    // 房主帶大家回房間時，沒回來的席位釋出，憑證作廢。
    apply(room, { type: 'finish', id: room.host });
    expect(room.members).toHaveLength(1);
    expect(apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.1' })).toMatchObject({ ok: false, reason: 'credential' });
  });

  it('等待與倒數階段斷線仍是離開；戰鬥中房主斷線房間解散', () => {
    const lobby = open();
    const join = apply(lobby, { type: 'join', profile: { name: '甲' }, version: '0.0.1', credential: 'x' });
    expect(join.ok && apply(lobby, { type: 'disconnect', id: join.id }).ok).toBe(true);
    expect(lobby.members).toHaveLength(1);
    expect(lobby.credentials).toEqual({});
    const { room } = started(2);
    apply(room, { type: 'disconnect', id: room.host });
    expect(room.closed).toBe(true);
  });

  it('重連的人沒斷線也能用憑證換新連線（舊連線尚未被發現中斷）', () => {
    const { room, guests } = started(2);
    expect(apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.1' })).toMatchObject({ ok: true, id: guests[0] });
    // 房主還沒發現斷線也要先暫停，重連者才接得上戰況。
    expect(room.resume).toBe(3);
    expect(paused(room)).toBe(true);
  });
  describe('斷線席位的投票與 AI 代理', () => {
    const vote = (room: ReturnType<typeof started>['room'], id: number, seat: number, choice: 'wait' | 'ai' | 'open') =>
      apply(room, { type: 'vote', id, seat, choice });

    it('所有在線真人同時選 AI 代理，席位由 AI 接管，戰鬥倒數後繼續', () => {
      const { room, host, guests } = started(3);
      apply(room, { type: 'disconnect', id: guests[0] });
      expect(vote(room, host, guests[0], 'ai')).toMatchObject({ ok: true });
      expect(room.members.find(m => m.id === guests[0])!.proxy).toBe(false);
      expect(paused(room)).toBe(true);
      vote(room, guests[1], guests[0], 'ai');
      expect(room.members.find(m => m.id === guests[0])).toMatchObject({ away: true, proxy: true });
      expect(room.resume).toBe(3);
      expect(paused(room)).toBe(true);
      for (let i = 0; i < 3; i++) apply(room, { type: 'tick' });
      expect(paused(room)).toBe(false);
    });

    it('有人選等待或開放席位，就不成立；改選後立即重新計算', () => {
      const { room, host, guests } = started(3);
      apply(room, { type: 'disconnect', id: guests[0] });
      vote(room, host, guests[0], 'ai');
      vote(room, guests[1], guests[0], 'wait');
      expect(room.members.find(m => m.id === guests[0])!.proxy).toBe(false);
      vote(room, guests[1], guests[0], 'open');
      expect(room.members.find(m => m.id === guests[0])!.proxy).toBe(false);
      vote(room, guests[1], guests[0], 'ai');
      expect(room.members.find(m => m.id === guests[0])!.proxy).toBe(true);
    });

    it('兩個席位同時斷線，各自獨立投票；一個被代理另一個還在等就仍暫停', () => {
      const { room, host, guests } = started(4);
      apply(room, { type: 'disconnect', id: guests[0] });
      apply(room, { type: 'disconnect', id: guests[1] });
      vote(room, host, guests[0], 'ai');
      vote(room, guests[2], guests[0], 'ai');
      vote(room, host, guests[1], 'ai');
      const [a, b] = guests.map(id => room.members.find(m => m.id === id)!);
      expect([a.proxy, b.proxy]).toEqual([true, false]);
      expect(paused(room)).toBe(true);
      expect(room.resume).toBe(0);
      apply(room, { type: 'force', id: host, seat: guests[1], choice: 'ai' });
      expect(b.proxy).toBe(true);
      expect(room.resume).toBe(3);
    });

    it('投票者自己斷線後，剩下的人重新計算', () => {
      const { room, host, guests } = started(3);
      apply(room, { type: 'disconnect', id: guests[0] });
      vote(room, host, guests[0], 'ai');
      apply(room, { type: 'disconnect', id: guests[1] });
      // 在線的只剩房主，而他選了 AI 代理。
      expect(room.members.find(m => m.id === guests[0])!.proxy).toBe(true);
    });

    it('房主強制 AI 代理，不管別人怎麼選；別人不能強制', () => {
      const { room, host, guests } = started(3);
      apply(room, { type: 'disconnect', id: guests[0] });
      vote(room, guests[1], guests[0], 'wait');
      expect(apply(room, { type: 'force', id: guests[1], seat: guests[0], choice: 'ai' })).toMatchObject({ ok: false, reason: 'host' });
      expect(apply(room, { type: 'force', id: host, seat: guests[0], choice: 'ai' })).toMatchObject({ ok: true });
      expect(room.members.find(m => m.id === guests[0])!.proxy).toBe(true);
      expect(room.resume).toBe(3);
    });

    it('只能替斷線且還沒被代理的席位投票；斷線的人不能投', () => {
      const { room, host, guests } = started(3);
      expect(vote(room, host, guests[0], 'ai')).toMatchObject({ ok: false, reason: 'vote' });
      apply(room, { type: 'disconnect', id: guests[0] });
      expect(vote(room, guests[0], guests[0], 'ai')).toMatchObject({ ok: false });
      expect(apply(room, { type: 'vote', id: host, seat: guests[0], choice: 'x' as 'ai' })).toMatchObject({ ok: false, reason: 'vote' });
      apply(room, { type: 'force', id: host, seat: guests[0], choice: 'ai' });
      expect(vote(room, host, guests[0], 'wait')).toMatchObject({ ok: false, reason: 'vote' });
    });

    it('被代理期間原玩家用憑證回來，立刻取回席位並先倒數', () => {
      const { room, host, guests } = started(2);
      apply(room, { type: 'disconnect', id: guests[0] });
      apply(room, { type: 'force', id: host, seat: guests[0], choice: 'ai' });
      for (let i = 0; i < 3; i++) apply(room, { type: 'tick' });
      expect(paused(room)).toBe(false);
      expect(apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.1' })).toMatchObject({ ok: true, id: guests[0] });
      expect(room.members.find(m => m.id === guests[0])).toMatchObject({ away: false, proxy: false });
      expect(room.resume).toBe(3);
      expect(paused(room)).toBe(true);
    });

    it('回房間時沒回來的席位（含被代理的）釋出，投票清空', () => {
      const { room, host, guests } = started(3);
      apply(room, { type: 'disconnect', id: guests[0] });
      vote(room, host, guests[0], 'wait');
      apply(room, { type: 'disconnect', id: guests[1] });
      apply(room, { type: 'force', id: host, seat: guests[1], choice: 'ai' });
      apply(room, { type: 'finish', id: host });
      expect(room.members.map(m => m.id)).toEqual([host]);
      expect(room.votes).toEqual({});
    });
  });
  describe('開放席位與接手', () => {
    const vote = (room: ReturnType<typeof started>['room'], id: number, seat: number, choice: 'wait' | 'ai' | 'open') =>
      apply(room, { type: 'vote', id, seat, choice });
    const newcomer = (name: string, extra: { password?: string; credential?: string } = {}) =>
      ({ type: 'join' as const, profile: { name }, version: '0.0.1', credential: 'new-' + name, ...extra });

    it('所有在線真人同時選開放席位，席位變成已開放；有人選別的就不成立', () => {
      const { room, host, guests } = started(3);
      apply(room, { type: 'disconnect', id: guests[0] });
      vote(room, host, guests[0], 'open');
      vote(room, guests[1], guests[0], 'ai');
      expect(room.members.find(m => m.id === guests[0])!.open).toBe(false);
      vote(room, guests[1], guests[0], 'open');
      expect(room.members.find(m => m.id === guests[0])).toMatchObject({ away: true, open: true, proxy: false });
      expect(paused(room)).toBe(true);
    });

    it('已開放後，這個席位的投票與房主強制都不能再用', () => {
      const { room, host, guests } = started(2);
      apply(room, { type: 'disconnect', id: guests[0] });
      expect(apply(room, { type: 'force', id: host, seat: guests[0], choice: 'open' })).toMatchObject({ ok: true });
      expect(room.members.find(m => m.id === guests[0])!.open).toBe(true);
      expect(vote(room, host, guests[0], 'ai')).toMatchObject({ ok: false, reason: 'vote' });
      expect(apply(room, { type: 'force', id: host, seat: guests[0], choice: 'ai' })).toMatchObject({ ok: false, reason: 'vote' });
    });

    it('新玩家免密碼接手開放席位：沿用席位編號與配裝，換成新名字，先倒數再繼續', () => {
      const { room, host, guests } = started(3);
      room.password = 'AB12';
      const seat = room.members.find(m => m.id === guests[0])!;
      const { color, loadout } = seat;
      apply(room, { type: 'disconnect', id: guests[0] });
      apply(room, { type: 'force', id: host, seat: guests[0], choice: 'open' });
      expect(apply(room, newcomer('新手'))).toMatchObject({ ok: true, id: guests[0] });
      expect(seat).toMatchObject({ name: '新手', color, loadout, away: false, open: false, proxy: false });
      expect(room.members).toHaveLength(3);
      expect(room.credentials[guests[0]]).toBe('new-新手');
      expect(room.resume).toBe(3);
      expect(paused(room)).toBe(true);
      for (let i = 0; i < 3; i++) apply(room, { type: 'tick' });
      expect(paused(room)).toBe(false);
    });

    it('沒有開放的席位，戰鬥中加入仍被拒絕；其他席位不因此免密碼', () => {
      const { room, host, guests } = started(3);
      room.password = 'AB12';
      expect(apply(room, newcomer('路人'))).toMatchObject({ ok: false, reason: 'started' });
      apply(room, { type: 'disconnect', id: guests[0] });
      expect(apply(room, newcomer('路人'))).toMatchObject({ ok: false, reason: 'started' });
      apply(room, { type: 'disconnect', id: guests[1] });
      apply(room, { type: 'force', id: host, seat: guests[0], choice: 'open' });
      // 只補上開放的那一席；另一席仍在等，戰鬥繼續暫停。
      expect(apply(room, newcomer('路人'))).toMatchObject({ ok: true, id: guests[0] });
      expect(room.members.find(m => m.id === guests[1])).toMatchObject({ away: true, open: false });
      expect(paused(room)).toBe(true);
      expect(room.resume).toBe(0);
      expect(apply(room, newcomer('路人二'))).toMatchObject({ ok: false, reason: 'started' });
    });

    it('接手後原玩家的舊憑證失效，並說明席位已被接手', () => {
      const { room, host, guests } = started(2);
      apply(room, { type: 'disconnect', id: guests[0] });
      apply(room, { type: 'force', id: host, seat: guests[0], choice: 'open' });
      apply(room, newcomer('新手'));
      const result = apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.1' });
      expect(result).toMatchObject({ ok: false, reason: 'credential' });
      expect(result.ok ? '' : result.message).toContain('接手');
      expect(apply(room, { type: 'rejoin', credential: 'new-新手', version: '0.0.1' })).toMatchObject({ ok: true, id: guests[0] });
      expect(JSON.stringify(view(room))).not.toContain('secret-0');
    });

    it('席位已開放但還沒人接手時，原玩家用憑證回來會取消開放', () => {
      const { room, host, guests } = started(2);
      apply(room, { type: 'disconnect', id: guests[0] });
      apply(room, { type: 'force', id: host, seat: guests[0], choice: 'open' });
      expect(apply(room, { type: 'rejoin', credential: 'secret-0', version: '0.0.1' })).toMatchObject({ ok: true });
      expect(room.members.find(m => m.id === guests[0])).toMatchObject({ away: false, open: false });
      expect(apply(room, newcomer('路人'))).toMatchObject({ ok: false, reason: 'started' });
    });

    it('回房間時沒人接手的開放席位釋出', () => {
      const { room, host, guests } = started(2);
      apply(room, { type: 'disconnect', id: guests[0] });
      apply(room, { type: 'force', id: host, seat: guests[0], choice: 'open' });
      apply(room, { type: 'finish', id: host });
      expect(room.members.map(m => m.id)).toEqual([host]);
      expect(room.phase).toBe('room');
    });
  });
  describe('房主轉移的接手順位', () => {
    it('順位是房間裡排在後面、還在線的成員；斷線的與房主自己不算', () => {
      const { room, host, guests } = started(4);
      expect(heirs(room)).toEqual(guests);
      apply(room, { type: 'disconnect', id: guests[0] });
      expect(heirs(room)).toEqual([guests[1], guests[2]]);
      // 轉移之後：原房主是斷線席位，新房主自己不算。
      room.host = guests[1];
      room.members.find(m => m.id === host)!.away = true;
      expect(heirs(room)).toEqual([guests[2]]);
    });
  });
});

describe('解鎖規則', () => {
  // 順序照主線：巨蟹 → 玄龜、巨鹿……
  const everything = [...bossIds] as string[];
  const make = (unlocked: string[] | undefined, target = 'dragon') => createRoom({ code: 'R', name: '房', host: { name: '房主', unlocked }, capacity: 4, version: '1.0.0', target });
  const join = (room: ReturnType<typeof make>, name: string, unlocked?: string[]) => {
    const result = apply(room, { type: 'join', profile: { name, unlocked }, version: '1.0.0', credential: 'c-' + name });
    if (!result.ok) throw Error(result.message);
    return result.id;
  };
  const choose = (room: ReturnType<typeof make>, boss: string) => apply(room, { type: 'target', id: room.host, boss });

  it('房主只能選每個人都解鎖的首領，拒絕時寫出是誰；同名的加上編號', () => {
    const room = make(everything, 'crab');
    join(room, '小狐', ['crab', 'stone']);
    join(room, '小狐', ['crab']);
    join(room, '老手', everything);
    expect(choose(room, 'dragon')).toMatchObject({ ok: false, reason: 'target', message: '小狐、小狐2P還沒解鎖白龍。' });
    expect(choose(room, 'stone')).toMatchObject({ ok: false, message: '小狐2P還沒解鎖玄龜。' });
    expect(room.target).toBe('crab');
    expect(lockedFor(room, 'crab')).toEqual([]);
    expect(choose(room, 'crab')).toMatchObject({ ok: true });
  });

  it('房主自己沒解鎖的也不能選，建房時就換成打得了的', () => {
    const room = make(['crab']);
    expect(room.target).toBe('crab');
    expect(choose(room, 'dragon')).toMatchObject({ ok: false, message: '房主還沒解鎖白龍。' });
  });

  it('有人加入使首領不成立：換成大家都能打、章節最前面的一隻，清除準備，記下是誰', () => {
    const room = make(everything);
    const old = join(room, '老手', everything);
    apply(room, { type: 'ready', id: room.host });
    const id = join(room, '新手', ['stone', 'crab']);
    expect(room.target).toBe('crab');
    expect(room.swap).toEqual({ from: 'dragon', to: 'crab', who: id });
    expect(room.members.map(member => member.ready)).toEqual([false, false, false]);
    // 房主重新選過，說明就收掉。
    expect(choose(room, 'stone').ok).toBe(true);
    expect(room.swap).toBeNull();
    expect(old).toBeGreaterThan(0);
  });

  it('首領仍然成立時，加入不會換首領，也不會有說明', () => {
    const room = make(everything, 'stone');
    join(room, '新手', ['crab', 'stone']);
    expect(room.target).toBe('stone');
    expect(room.swap).toBeNull();
  });

  it('打贏後回報新解鎖的首領，大家都有了就能選；不能替別人回報、也不會變少', () => {
    const room = make(everything, 'crab'), id = join(room, '新手', ['crab']);
    expect(choose(room, 'stone').ok).toBe(false);
    expect(apply(room, { type: 'unlocked', id, bosses: ['stone', '不存在的'] }).ok).toBe(true);
    expect(choose(room, 'stone').ok).toBe(true);
    apply(room, { type: 'unlocked', id, bosses: [] });
    expect(lockedFor(room, 'stone')).toEqual([]);
    expect(apply(room, { type: 'unlocked', id: 99, bosses: ['dragon'] }).ok).toBe(false);
  });

  it('接手開放的席位也要解鎖這隻首領，拒絕後席位仍然開放給別人', () => {
    const room = make(everything), gone = join(room, '老手', everything);
    for (const { id } of room.members) apply(room, { type: 'ready', id });
    for (let i = 0; i < 3; i++) apply(room, { type: 'tick', seed: 5 });
    expect(room.phase).toBe('started');
    apply(room, { type: 'disconnect', id: gone });
    apply(room, { type: 'force', id: room.host, seat: gone, choice: 'open' });
    expect(apply(room, { type: 'join', profile: { name: '新手', unlocked: ['crab'] }, version: '1.0.0', credential: 'n' }))
      .toMatchObject({ ok: false, reason: 'target', message: '他們正在打白龍，你還沒解鎖這隻首領，不能接手席位。' });
    expect(room.members.find(({ id }) => id === gone)).toMatchObject({ name: '老手', open: true, away: true });
    expect(join(room, '高手', everything)).toBe(gone);
    expect(room.members.find(({ id }) => id === gone)).toMatchObject({ name: '高手', open: false, away: false });
  });
});

describe('配裝來自自己的新存檔', () => {
  const drawn = (hero: string) => hero === 'chidori' ? ['default', 'festival', 'guard'] : ['default'];
  it('剛開始玩：兩位夥伴、旅劍、沒有被動、平常的衣服、只有巨蟹', () => {
    const kit = kitOf(newCampaign(), drawn);
    expect(kit.heroes).toEqual(['chidori', 'homura']);
    expect(kit.blades).toEqual(['basic']);
    expect(kit.passives).toEqual([]);
    expect(kit.bosses).toEqual(['crab']);
    expect(kit.costumes('chidori')).toEqual(['default']);
    expect(kit.target).toBe('crab');
  });
  it('只列出有的劍、學會的被動、有的造型；存檔裡裝著卻沒有的換回預設', () => {
    const save = structuredClone(newCampaign()) as ReturnType<typeof newCampaign>, hero = save.party[0]!;
    Object.assign(save.crab, { owned: true, wins: 3, seen: true });
    Object.assign(save.dragon, { owned: false, wins: 1, seen: true });
    Object.assign(save.costumes.owned, { chidori: ['festival', '沒畫出來的'] });
    Object.assign(save.costumes.worn, { chidori: 'guard' });
    Object.assign(save.loadouts[0]![hero]!, { weapon: 'dragon', passive: 'crab' });
    const kit = kitOf(save, drawn);
    expect(kit.blades).toEqual(['basic', 'crab']);
    expect(kit.passives).toEqual(['crab']);
    expect(kit.costumes('chidori')).toEqual(['default', 'festival']);
    expect(kit.worn('chidori')).toBe('default');
    expect(kit.loadout).toMatchObject({ weapon: 'basic', passive: 'crab' });
  });
});

describe('別人傳來的房間資料', () => {
  it('不認得的角色、劍、被動、首領換成預設；造型只收得像代號的', () => {
    expect(knownLoadout({ hero: '<img>', weapon: '__proto__', passive: 'constructor', costume: '"><b>' })).toEqual({ hero: 'chidori', weapon: 'basic', passive: null });
    expect(knownLoadout(null)).toEqual({ hero: 'chidori', weapon: 'basic', passive: null });
    expect(knownLoadout({ hero: 'yukino', weapon: 'crab', passive: 'dragon', costume: 'festival' })).toEqual({ hero: 'yukino', weapon: 'crab', passive: 'dragon', costume: 'festival' });
    expect(knownBoss('toString')).toBe('crab');
    expect(knownBoss('dragon')).toBe('dragon');
    expect(knownBosses(['dragon', 'x', 3, 'crab'])).toEqual(expect.arrayContaining(['dragon', 'crab']));
    expect(knownBosses(['dragon', 'x', 3, 'crab'])).toHaveLength(2);
    expect(knownBosses('dragon')).toBeUndefined();
  });
  it('正常的房間原樣收下；缺成員、重複席位或看不懂階段的整份不收', () => {
    const room = createRoom({ code: 'R', name: '房', host: { name: '房主', loadout: { hero: 'homura', weapon: 'basic', passive: null } }, capacity: 3, version: '1.0.0', target: 'crab' });
    apply(room, { type: 'join', profile: { name: '甲' }, version: '1.0.0' });
    apply(room, { type: 'chat', id: 2, text: '你好' });
    const sent = JSON.parse(JSON.stringify(view(room))), got = knownRoom(sent)!;
    expect(got.members.map(({ id, name }) => [id, name])).toEqual([[1, '房主'], [2, '甲']]);
    expect(got).toMatchObject({ code: 'R', capacity: 3, host: 1, target: 'crab', phase: 'room', chat: [{ from: 2, name: '甲', text: '你好' }] });
    for (const bad of [null, 'x', [], {}, { ...sent, members: [] }, { ...sent, phase: '壞掉' }, { ...sent, members: [sent.members[0], sent.members[0]] }]) expect(knownRoom(bad)).toBeNull();
    const odd = knownRoom({ ...sent, target: '???', capacity: 99, members: [{ ...sent.members[0], color: 500, name: 7, loadout: { hero: 'x' } }], swap: { from: 'x', to: 'dragon', who: 1 } })!;
    expect(odd).toMatchObject({ target: 'crab', capacity: 4, swap: { from: 'crab', to: 'dragon', who: 1 } });
    expect(odd.members[0]).toMatchObject({ color: 0, loadout: { hero: 'chidori' } });
    expect(odd.members[0]!.name).not.toBe('');
  });
});

describe('連線版本', () => {
  it('新版和離線單檔的版本不同，互相進不了同一間房', () => {
    expect(gameVersion()).toBe(onlineVersion);
    expect(gameVersion(legacyVersion)).toBe(legacyVersion);
    const host = open(4, onlineVersion), old = open(4, legacyVersion);
    expect(apply(host, { type: 'join', profile: { name: '舊' }, version: legacyVersion })).toMatchObject({ ok: false, reason: 'version', message: expect.stringContaining('請訪客更新遊戲') });
    expect(apply(old, { type: 'join', profile: { name: '新' }, version: onlineVersion })).toMatchObject({ ok: false, reason: 'version', message: expect.stringContaining('請房主更新遊戲') });
  });
});
