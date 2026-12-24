import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Motion } from '../../src/game/bosses/action';
import { type BossPlay, BossPlayer } from '../../src/game/bosses/player';
import { BossSkeleton } from '../../src/game/bosses/skeleton';
import { skins } from '../../src/game/bosses/skins';
import type { BossAction, BossDef, BossLayout, Moment, Point } from '../../src/game/bosses/types';
import type { Spot } from '../../src/game/puppet/skeleton';
import { budgets } from '../../src/game/shell/asset-rules';
// @ts-expect-error 素材工具是純 JavaScript，沒有型別
import { bossProblems } from '../../scripts/art/boss-check.mjs';

const json = <T = any>(file: string): T => JSON.parse(readFileSync(file, 'utf8'));
const defs = import.meta.glob<BossDef>('../../src/game/bosses/*/index.ts', { eager: true, import: 'default' });
const bosses = Object.entries(defs).map(([path, def]) => {
  const id = path.split('/').at(-2)!, layout = json<BossLayout>(`src/assets/bosses/${id}/layout.json`), skeleton = new BossSkeleton(layout, def.rig);
  return { id, def, layout, skeleton, make: () => new BossPlayer(skeleton, def.actions) };
});
type Shot = Record<string, Spot>;
/** 每個零件的關節，加上離關節很遠的一點，才看得出只有轉動的差別。 */
const shot = (player: BossPlayer): Shot => { const posture = player.posture(); return { ...posture.spots(), ...Object.fromEntries(posture.skeleton.bones.map(({ id, pivot: [x, y] }) => [id + ' 外端', posture.at(id, [x + 200, y])])) }; };
const apart = (a: Shot, b: Shot) => Math.max(...Object.keys(a).map(key => Math.hypot(a[key]![0] - b[key]![0], a[key]![1] - b[key]![1])));
/** 播一次，記下每個時刻。step 是一格幾毫秒。 */
const listen = (player: BossPlayer, action: string, step: number, options: BossPlay = {}) => {
  const heard: [Moment, number][] = [], from = player.now;
  player.play(action, { ...options, on: (moment, ms) => { heard.push([moment, ms - from]); } });
  const total = player.length;
  while (player.now < from + total + step) player.advance(step);
  return { heard, total };
};
const crab = bosses.find(({ id }) => id === 'crab')!;

it('有巨蟹，五個動作都在，每個都有中文名字', () => {
  expect(Object.keys(crab.def.actions)).toEqual(expect.arrayContaining(['idle', 'enter', 'claws', 'hurt', 'broken']));
  for (const { name } of Object.values(crab.def.actions)) expect(name).toMatch(/^[\u4e00-\u9fff]+$/);
});

describe.each(bosses)('$id', ({ id, def, layout, skeleton, make }) => {
  const moves = Object.entries(def.actions) as [string, BossAction][], once = moves.filter(([, { loop }]) => !loop), { ground, room, middle } = def.rig;

  it('定稿姿勢時每個零件都在原來的位置', () => {
    const still = skeleton.solve(skeleton.rest.slice()), points: Point[] = [[0, 0], [1536, 0], [0, 1024]];
    for (const bone of skeleton.bones) for (const point of points) { const [x, y] = still.at(bone.id, point); expect(Math.hypot(x - point[0], y - point[1]), bone.id).toBeLessThan(.001); }
    expect(Math.max(...still.stretch.map(k => Math.abs(k - 1)))).toBeLessThan(1e-6);
  });

  it.each(once)('%s：每個時刻依序各送一次，時間正確，和畫面速度無關', (action, spec) => {
    const motion = new Motion(action, spec, skeleton), want = motion.moments.map(({ name, at }) => [name, at * 1000]);
    expect(want.at(-1)![0]).toBe('end');
    for (const step of [1000 / 144, 1000 / 60, 37, 5000]) {
      const { heard } = listen(make(), action, step);
      expect(heard.map(([name]) => name)).toEqual(want.map(([name]) => name));
      heard.forEach(([, ms], i) => expect(ms).toBeCloseTo(want[i]![1] as number, 6));
    }
  });
  it.each(once)('%s：指定總長度時全部等比例縮放', action => {
    const plain = listen(make(), action, 16);
    for (const ms of [plain.total / 3, plain.total * 1.7]) {
      const { heard, total } = listen(make(), action, 16, { ms });
      expect(total).toBeCloseTo(ms, 6);
      heard.forEach(([, at], i) => expect(at / ms).toBeCloseTo(plain.heard[i]![1] / plain.total, 9));
    }
  });
  it('長度給 0 就是立刻播完，不是用自然速度', () => {
    for (const [action] of once) { const player = make(); player.play(action, { ms: 0 }); expect(player.length, action).toBeLessThanOrEqual(1); }
  });
  it('循環動作每一圈都接得起來', () => {
    for (const [action, spec] of moves.filter(([, { loop }]) => loop)) {
      const motion = new Motion(action, spec, skeleton), from = skeleton.solve(motion.sample(0)), to = skeleton.solve(motion.sample(spec.seconds - 1e-6));
      expect(apart(from.spots(), to.spots()), action).toBeLessThan(.1);
    }
  });

  it('同一時刻永遠是同樣的姿勢，和畫面速度無關', () => {
    const pose = (step: number) => { const player = make(); player.play('claws' in def.actions ? 'claws' : moves[0]![0]); while (player.now < 900) player.advance(Math.min(step, 900 - player.now)); return shot(player); };
    expect(apart(pose(4), pose(100 / 3))).toBeLessThan(.5);
  });
  it('任何動作播到任何時候都能打斷，不會跳動', () => {
    for (const [from] of moves) for (const [to] of moves.filter(([, { settle }]) => settle !== 0)) for (const share of [.03, .2, .37, .5, .8]) {
      const player = make();
      player.play(from); player.advance(player.length * share);
      const before = shot(player), lift = player.posture().value('lift');
      player.play(to);
      expect(apart(before, shot(player)), `${from} ${share} → ${to} 換的那一刻`).toBeLessThan(.01);
      expect(player.posture().value('lift'), `${from} → ${to} 的高度`).toBeCloseTo(lift, 6);
      // 連續打斷也一樣
      player.advance(30);
      const again = shot(player);
      if (def.actions[from]!.settle === 0) continue;
      player.play(from);
      expect(apart(again, shot(player)), `${from} → ${to} → ${from}`).toBeLessThan(.01);
    }
  });

  it.each(moves)('%s：踩著地的腳不滑，腳不會被拉長，鉗子和身體不插進地裡', (action, spec) => {
    const player = make(), planted = new Map<number, Spot>();
    player.play(action);
    const end = spec.seconds * 1000;
    for (let t = 0; t <= end; t += 1000 / 60) {
      player.to(t);
      const posture = player.posture();
      expect(Math.max(...posture.stretch), `第 ${(t / 1000).toFixed(2)} 秒腳被拉長`).toBeLessThan(1.12);
      skeleton.limbs.forEach(({ id: limb, tip }, i) => {
        const [x, y] = posture.feet[i]!;
        expect(y, limb + ' 低於地面').toBeLessThanOrEqual(tip[1] + .01);
        if (tip[1] - y > .5 || posture.value('lift') > .5) { planted.delete(i); return; }
        const at = planted.get(i) ?? planted.set(i, [x, y]).get(i)!;
        expect(Math.abs(x - at[0]), `${limb} 在第 ${(t / 1000).toFixed(2)} 秒滑動`).toBeLessThan(.01);
      });
      // 四個角都往下看，圖的實際邊緣只會更高；水花會蓋住最後一小段
      for (const [part, points] of Object.entries(low)) for (const point of points) expect(posture.at(part, point)[1], `${part} 在第 ${(t / 1000).toFixed(2)} 秒插進地裡`).toBeLessThan(ground + 14);
    }
  });
  /** 會碰到地的零件最低的幾個點。 */
  const low: Record<string, Point[]> = id === 'crab' ? { 'big-lower': [[150, 760], [310, 757], [440, 720], [130, 690]], 'big-claw': [[140, 620], [110, 540], [500, 700]], body: [[760, 686], [550, 570]] } : {};
  it('收勢時收回去的腳也是抬起來走的，不是拖回去', () => {
    for (const [action] of once) {
      const player = make();
      player.play(action); player.advance(player.length * .55); player.play('idle');
      let last = player.posture().feet.map(([x, y]) => [x, y] as Spot);
      for (let t = 0; t < 400; t += 4) {
        player.advance(4);
        const now = player.posture().feet;
        now.forEach(([x, y], i) => { if (Math.abs(x - last[i]![0]) > .6) expect(skeleton.limbs[i]!.tip[1] - y, `${action} 接回待機時第 ${i} 隻腳貼著地移動`).toBeGreaterThan(.2); });
        last = now.map(([x, y]) => [x, y] as Spot);
      }
    }
  });

  it('每個動作、每個階段都畫在立牌的範圍內', () => {
    const list = skins(layout, skeleton);
    for (const [action, spec] of moves) for (const form of [0, 3]) {
      const player = make();
      player.play(action);
      for (let t = 0; t <= spec.seconds * 1000; t += 100) {
        player.to(t);
        const posture = player.posture(), forms = [0, 1, 2, 3].map(i => i === form ? 1 : 0);
        for (const skin of list) {
          const spots = new Float32Array(skin.count * 3), cover = new Float32Array(skin.count);
          skin.place({ posture, forms, time: t / 1000 + form, stir: 1 }, spots, cover, 0);
          // 只記超出最多的那一點，逐點比對會慢到逾時
          let over = -Infinity;
          for (let i = 0; i < skin.count; i++) if (cover[i]! > 0) { const y = ground - spots[i * 3 + 1]!; over = Math.max(over, Math.abs(spots[i * 3]! - middle) - room.side, y - room.up, -y - room.down); }
          expect(over, `${action} 第 ${form + 1} 階 ${t} 毫秒 ${skin.art.id} 超出立牌`).toBeLessThan(0);
        }
      }
    }
  });

  it('四個階段都有名字和顏色，附加零件只在自己的階段出現', () => {
    expect(layout.grades).toHaveLength(4);
    const list = skins(layout, skeleton), posture = make().posture(), shown = (form: number) => list.filter(skin => { const cover = new Float32Array(skin.count); skin.place({ posture, forms: [0, 1, 2, 3].map(i => i === form ? 1 : 0), time: 0, stir: 0 }, new Float32Array(skin.count * 3), cover, 0); return cover.some(k => k > 0); }).map(({ art }) => art.id);
    const all = [0, 1, 2, 3].map(shown);
    all.forEach((ids, form) => { for (const name of ids) if (name.startsWith('form')) expect(name.startsWith(`form${form + 1}-`)).toBe(true); });
    expect(new Set(all.map(ids => ids.join())).size).toBe(4);
  });

  it('素材加上牠的戰場在上限內，對位資料沒有缺漏', () => {
    const size = (folder: string) => existsSync(folder) ? readdirSync(folder).reduce((sum, file) => sum + statSync(`${folder}/${file}`).size, 0) : 0;
    const field = readdirSync('src/assets/scenes').filter(name => name === id || json(`src/assets/scenes/${name}/asset.json`).boss === id);
    const total = [`src/assets/bosses/${id}`, ...field.map(name => 'src/assets/scenes/' + name)].reduce((sum, folder) => sum + size(folder), 0);
    expect(size(`src/assets/bosses/${id}`)).toBeGreaterThan(100_000);
    expect(total).toBeLessThan(budgets.boss);
    const files = { boss: `art/bosses/${id}/boss.json`, parts: `art/bosses/${id}/parts.json`, stages: `art/bosses/${id}/stages.json` };
    expect(bossProblems(files, { boss: json(files.boss), parts: json(files.parts), stages: json(files.stages) })).toEqual([]);
  });
});

describe('巨蟹的重量', () => {
  const height = (action: string, ms: number, mark: string) => { const player = crab.make(); player.play(action); player.to(ms); return player.posture().mark(mark); };
  it('雙鉗交擊：命中的那一刻兩支鉗子已經撞在一起，蓄力時離得很遠', () => {
    const gap = (ms: number) => { const a = height('claws', ms, 'big-claw'), b = height('claws', ms, 'small-claw'); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    expect(gap(800)).toBeGreaterThan(420);
    expect(gap(1022)).toBeLessThan(gap(800) * .62);
  });
  it('蓄力時大鉗往後往上拉開、張到最大，命中後彈開再收', () => {
    const at = (ms: number) => { const player = crab.make(); player.play('claws'); player.to(ms); const p = player.posture(), [ax, ay] = p.at('big-lower', [0, 0]), [bx, by] = p.at('big-lower', [100, 0]), [cx, cy] = p.at('big-claw', [0, 0]), [dx, dy] = p.at('big-claw', [100, 0]);
      return { claw: p.mark('big-claw'), core: p.mark('core'), open: (Math.atan2(dy - cy, dx - cx) - Math.atan2(by - ay, bx - ax)) * 180 / Math.PI }; };
    const rest = at(0), wound = at(860), hit = at(1022), after = at(1400);
    expect(wound.claw[0] - rest.claw[0], '往後').toBeGreaterThan(150);
    expect(rest.claw[1] - wound.claw[1], '往上').toBeGreaterThan(250);
    expect(wound.open - hit.open, '張開').toBeGreaterThan(30);
    expect(wound.core[0] - rest.core[0], '身體後坐').toBeGreaterThan(60);
    expect(wound.claw[0] - hit.claw[0], '撲出去').toBeGreaterThan(400);
    expect(after.claw[1], '彈開').toBeLessThan(hit.claw[1] - 40);
  });
  it('蓄力比出手慢四倍以上，命中後有停頓', () => {
    const { moments } = new Motion('claws', crab.def.actions.claws!, crab.skeleton), at = (name: string) => moments.find(moment => moment.name === name)!.at;
    expect(at('launch')).toBeGreaterThan((at('hit') - at('launch')) * 4);
    const moved = (from: number, to: number) => Math.hypot(...[0, 1].map(i => height('claws', to, 'big-claw')[i]! - height('claws', from, 'big-claw')[i]!) as [number, number]);
    expect(moved(at('hit') * 1000 + 25, at('hit') * 1000 + 75)).toBeLessThan(moved(at('hit') * 1000 - 50, at('hit') * 1000) * .15);
  });
  it('登場第一格就在天上，不會先閃一下站在場上的樣子', () => {
    const player = crab.make();
    player.advance(700); player.play('enter');
    expect(player.posture().value('lift')).toBeGreaterThan(1000);
    expect(player.posture().value('tide')).toBe(0);
    // 腳也要是空中的樣子，礁石和珊瑚不能帶著上一個動作的晃動
    const start = crab.skeleton.solve(new Motion('enter', crab.def.actions.enter!, crab.skeleton).sample(0));
    expect(apart(player.posture().spots(), start.spots())).toBeLessThan(.001);
    expect(player.posture().at('coral-a', [757, 100])[0]).toBeCloseTo(start.at('coral-a', [757, 100])[0], 6);
  });
  it('從天上掉下來時，礁石和珊瑚不會在半空中亂甩', () => {
    const player = crab.make(), tilt = (id: string) => { const p = player.posture(), [ax, ay] = p.at(id, [0, 0]), [bx, by] = p.at(id, [100, 0]); return Math.atan2(by - ay, bx - ax) * 180 / Math.PI; };
    player.play('enter');
    let most = 0;
    for (let t = 0; t < 200; t += 5) { player.to(t); most = Math.max(most, Math.abs(tilt('coral-a') - tilt('body'))); }
    expect(most).toBeLessThan(1.5);
  });
  it('落地時身體往下壓，之後才撐起來', () => {
    const land = crab.def.actions.enter!.moments!.find(([, name]) => name === 'land')![0] * 1000;
    expect(height('enter', land + 180, 'core')[1] - height('enter', land, 'core')[1]).toBeGreaterThan(60);
    expect(height('enter', land + 700, 'core')[1]).toBeLessThan(height('enter', land + 180, 'core')[1] - 60);
  });
  it('背上的礁石和珊瑚比身體晚停', () => {
    const player = crab.make(), tilt = (id: string) => { const p = player.posture(), [ax, ay] = p.at(id, [0, 0]), [bx, by] = p.at(id, [100, 0]); return Math.atan2(by - ay, bx - ax) * 180 / Math.PI; };
    player.play('hurt'); player.to(120);
    const swing: number[] = [];
    for (let t = 120; t < 900; t += 20) { player.to(t); swing.push(tilt('coral-a') - tilt('body')); }
    expect(Math.max(...swing) - Math.min(...swing)).toBeGreaterThan(3);
    player.sway = 0;
    expect(tilt('coral-a') - tilt('body')).toBeCloseTo(0, 6);
  });
});

describe('寫錯會講清楚', () => {
  const act = (spec: Partial<BossAction>) => () => new Motion('試', { name: '試', seconds: 1, keys: {}, ...spec } as BossAction, crab.skeleton);
  it.each<[string, Partial<BossAction>, RegExp]>([
    ['數值名稱', { keys: { 'big-clow.r': [[0, 0]] } }, /沒有「big-clow\.r」/],
    ['時間倒退', { keys: { 'body.r': [[0, 0], [.5, 1], [.4, 2]] } }, /沒有遞增/],
    ['超出長度', { keys: { 'body.r': [[0, 0], [1.5, 1]] } }, /超出動作長度/],
    ['事件超出長度', { moments: [[1.5, 'hit']] }, /事件 hit .*超出動作長度/],
    ['踩著地橫移', { keys: { 'near-1.x': [[0, 0], [.5, 40]] } }, /near-1 .*踩著地/],
  ])('%s', (_, spec, reason) => expect(act(spec)).toThrow(reason));
  it('抬著腳移動就可以', () => expect(act({ keys: { 'near-1.x': [[0, 0], [.5, 40]], 'near-1.y': [[0, 0], [.25, -30], [.5, 0]] } })).not.toThrow());
  it('接到不存在的動作、少了待機', () => {
    expect(() => new BossPlayer(crab.skeleton, { idle: crab.def.actions.idle!, bad: { name: '壞', seconds: 1, next: 'none', keys: {} } })).toThrow(/none/);
    expect(() => new BossPlayer(crab.skeleton, {})).toThrow(/idle/);
    expect(() => crab.make().play('none')).toThrow(/none/);
  });
  it('骨架用到不存在的零件', () => expect(() => new BossSkeleton(crab.layout, { ...crab.def.rig, eyes: ['eye-none'] })).toThrow(/eye-none/));
  it('對位資料缺東西時逐條列出', () => {
    const files = { boss: 'boss.json', parts: 'parts.json', stages: 'stages.json' }, data = () => ({ boss: json('art/bosses/crab/boss.json'), parts: json('art/bosses/crab/parts.json'), stages: json('art/bosses/crab/stages.json') });
    const bad = data();
    delete bad.parts.parts[3].pivot; delete bad.boss.covers[0].feather; bad.stages.stages[1].behind[1].p = 'spike9'; bad.boss.extend.nothing = [[0, 0], [1, 1], [2, 2]];
    const list = bossProblems(files, bad).join('\n');
    expect(list).toMatch(/small-palm.*pivot/); expect(list).toMatch(/第 2 階.*spike9/); expect(list).toMatch(/nothing.*不是零件/); expect(list).toMatch(/shell-front.*feather/);
    expect(bossProblems(files, data(), (path: string) => !path.endsWith('body.png'))).toEqual([expect.stringMatching(/身體.*body\.png/)]);
  });
});
