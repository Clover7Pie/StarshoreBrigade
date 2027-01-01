import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { PerspectiveCamera, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Motion } from '../../src/game/bosses/action';
import { fitted } from '../../src/game/screens/codex/fit';
import { battleIds, battleOf, strikeOf } from '../../src/game/bosses/battle';
import { Boss } from '../../src/game/bosses/boss';
import { EffectMesh } from '../../src/game/bosses/effect-mesh';
import { type BossPlay, BossPlayer } from '../../src/game/bosses/player';
import { BossSkeleton } from '../../src/game/bosses/skeleton';
import { skins } from '../../src/game/bosses/skins';
import type { BossAction, BossDef, BossLayout, EffectSpec, Moment, Point, ShowLayout } from '../../src/game/bosses/types';
import type { Spot } from '../../src/game/puppet/skeleton';
import { budgets } from '../../src/game/shell/asset-rules';
import { type BossId, bossIds } from '../../src/hunt/roster';
import { assets } from '../../src/game/shell/catalog';
// @ts-expect-error 素材工具是純 JavaScript，沒有型別
import { bossProblems, showProblems } from '../../scripts/art/boss-check.mjs';

const json = <T = any>(file: string): T => JSON.parse(readFileSync(file, 'utf8'));
const defs = import.meta.glob<BossDef>('../../src/game/bosses/*/index.ts', { eager: true, import: 'default' });
const bosses = Object.entries(defs).map(([path, def]) => {
  const id = path.split('/').at(-2)!, layout = json<BossLayout>(`src/assets/bosses/${id}/layout.json`), skeleton = new BossSkeleton(layout, def.rig);
  const file = `src/assets/bosses/${id}-show/layout.json`, show = existsSync(file) ? json<ShowLayout>(file) : undefined;
  return { id, def, layout, skeleton, show, make: () => new BossPlayer(skeleton, def.actions) };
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

it('十隻首領的動作、戰鬥資料、小圖都有', () => {
  expect(bosses.map(({ id }) => id).sort()).toEqual([...bossIds].sort()); expect(battleIds().sort()).toEqual([...bossIds].sort());
  for (const id of bossIds) expect(assets.get('scenes/harbor-foe-' + id), id).toBeDefined();
});

const big = ['claws', 'surf', 'eddy', 'breaker'], evolves = ['evolve-2', 'evolve-3', 'evolve-4'];
it('有巨蟹，十三個動作都在，每個都有中文名字', () => {
  expect(Object.keys(crab.def.actions).sort()).toEqual(['idle', 'enter', 'hurt', 'broken', 'defeat', 'calm', ...big, ...evolves].sort());
  for (const { name } of Object.values(crab.def.actions)) expect(name).toMatch(/^[\u4e00-\u9fff]+$/);
});

describe.each(bosses)('$id', ({ id, def, layout, skeleton, show, make }) => {
  const moves = Object.entries(def.actions) as [string, BossAction][], once = moves.filter(([, { loop }]) => !loop), { ground, room, middle } = def.rig, strikes = Object.values(battleOf(id as BossId).strikes).map(({ action }) => action);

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
  it.each(moves)('%s 播到任何時候都能打斷，不會跳動', from => {
    for (const [to] of moves.filter(([, { settle }]) => settle !== 0)) for (const share of [.03, .2, .37, .5, .8]) {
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
  const low: Record<string, Point[]> = id === 'crab' ? { 'big-lower': [[150, 760], [310, 757], [440, 720], [130, 690]], 'big-claw': [[140, 620], [110, 540], [500, 700]], body: [[760, 686], [550, 570]] } : id === 'sand' ? { 'near-lower': [[250, 835], [340, 850]], 'near-claw': [[230, 800]], body: [[1000, 770]] } : id === 'silk' ? { 'fang-a': [[276, 680]], 'fang-b': [[322, 682]], abdomen: [[800, 684], [980, 692]], body: [[560, 690]] } : {};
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
    const total = [`src/assets/bosses/${id}`, `src/assets/bosses/${id}-show`, ...field.map(name => 'src/assets/scenes/' + name)].reduce((sum, folder) => sum + size(folder), 0);
    expect(size(`src/assets/bosses/${id}`)).toBeGreaterThan(100_000);
    expect(total).toBeLessThan(budgets.boss);
    const files = { boss: `art/bosses/${id}/boss.json`, parts: `art/bosses/${id}/parts.json`, stages: `art/bosses/${id}/stages.json` };
    expect(bossProblems(files, { boss: json(files.boss), parts: json(files.parts), stages: json(files.stages) })).toEqual([]);
    if (show) expect(showProblems(`art/bosses/${id}/show.json`, json(`art/bosses/${id}/show.json`))).toEqual([]);
  });

  it('每一招剛好命中一次，用到的特效圖都在圖集裡', () => {
    for (const [action, { moments = [], effects = [] }] of moves) {
      expect(moments.filter(([, name]) => name === 'hit').length, action).toBe(strikes.includes(action) ? 1 : 0);
      for (const { art } of effects as readonly EffectSpec[]) for (const name of typeof art === 'string' ? [art] : art.map(([, name]) => name)) expect(show?.arts[name], `${action} 的 ${name}`).toBeTruthy();
    }
  });
  it('換外觀的時候整隻都蓋在白光裡，看不到突然換圖', () => {
    for (const [action, spec] of moves) {
      const player = make(), end = spec.seconds * 1000;
      player.play(action);
      for (let t = 0; t <= end; t += 10) {
        player.to(t);
        const posture = player.posture(), calm = posture.value('calm');
        if (!spec.loop && calm > .02 && calm < .98) expect(posture.value('flare'), `${action} 第 ${t} 毫秒換成平靜的樣子`).toBeGreaterThan(.95);
        if (spec.morph && player.progress >= spec.morph[0] && player.progress < spec.morph[0] + .02) expect(posture.value('flare'), `${action} 開始換外觀`).toBeGreaterThan(.9);
      }
    }
  });
});

for (const { id, def, layout, show } of bosses) it(`${id} 放進圖鑑的框：時間停著也直接平靜，四階都量得到最寬最高`, () => {
  const boss = new Boss(def, layout, new Texture(), undefined, { layout: show!, map: new Texture() }), calm = () => boss.player.posture().value('calm');
  for (const form of [0, 1, 2, 3]) {
    boss.reset(); if (form) { boss.form(form - 1); boss.evolve(form); boss.advance(form * 400); } else boss.advance(500);
    boss.reset(); boss.form(0); boss.play('calm', { cut: true }); boss.advance(0);
    expect(calm(), `從第 ${form + 1} 階`).toBe(1); expect(boss.player.shows.every(({ motion }) => motion.id === 'calm')).toBe(true);
  }
  // 換過的樣子不影響量到的大小，量了也不會改掉現在的樣子
  const all = boss.reaches(); expect(calm()).toBe(1); expect(all).toHaveLength(4);
  for (const { left, right, up } of all) { expect(up).toBeGreaterThan(.8); expect(up).toBeLessThan(2.2); expect(Math.min(left, right)).toBeGreaterThan(.3); }
  // 放進大小不同的框：每一階都完整，第一階不會太小，越後面越高
  for (const [tall, room] of [[3, 6], [4, 4], [3, 9]] as const) {
    const { height, stature, shift } = fitted(all, tall, room), tops = all.map(({ up }, i) => up * height * stature[i]!);
    all.forEach(({ left, right, up }, i) => { const size = height * stature[i]!; expect(up * size).toBeLessThanOrEqual(tall * .951); expect(left * size - shift).toBeLessThanOrEqual(room * .476); expect(right * size + shift).toBeLessThanOrEqual(room * .476); });
    // 框太窄時，第一階最多放大到左右頂滿
    if ((all[0]!.left + all[0]!.right) * height * stature[0]! < room * .94) expect(tops[0]! / tops[3]!).toBeGreaterThan(.74); expect(stature[3]).toBe(1);
    if (id === 'eclipse' && room > 4) { expect(tops[0]! / tops[3]!).toBeLessThan(.8); for (const i of [1, 2, 3]) expect(tops[i]! - tops[i - 1]!).toBeCloseTo((tops[3]! - tops[0]!) / 3, 5); }
  }
});

it('每一階的招式都找得到自己的動作，四招不重複', () => {
  for (const { id, def } of bosses) {
    const acts = [0, 1, 2, 3].map(form => strikeOf(id as BossId, form)!.action);
    expect(new Set(acts).size, id).toBe(4); for (const act of acts) expect(def.actions[act], `${id} ${act}`).toBeDefined();
  }
  // 白龍第三、四招在規則裡是同一個代號，也要演成不一樣的
  expect([0, 1, 2, 3].map(form => strikeOf('dragon', form)!.action)).toEqual(['sweep', 'breath', 'fullmoon', 'eclipse']);
});

describe('大招、換階和被打倒', () => {
  const spec = (action: string) => crab.def.actions[action]! as BossAction, hit = (action: string) => new Motion(action, spec(action), crab.skeleton).moments.find(({ name }) => name === 'hit')!.at;
  const boss = () => new Boss(crab.def, crab.layout, new Texture(), undefined, { layout: crab.show!, map: new Texture() }), forms = (it: Boss) => [...(it as unknown as { forms: number[] }).forms];
  /** 這個時刻畫面上每一片特效的樣子。 */
  const seen = (player: BossPlayer) => player.shows.flatMap(({ motion, t, gone }) => motion.effects.map(effect => effect.at(t, player.posture())).filter(now => now).map(now => ({ ...now, gone })));
  const light = () => Object.fromEntries(['key', 'haze', 'fog', 'fogFrom', 'flash'].map(name => [name, { value: 0 }]));
  const place = { x: 3.4, y: -1.2, z: -3.4, tall: 11, scale: .0074, middle: 800, ground: 944 }, normal = { calm: false, low: false };
  const drawn = (mesh: EffectMesh) => mesh.meshes.map(({ visible, geometry }) => visible ? geometry.drawRange.count : 0);

  it('越後面的招越長、蓄力越久，換階一次比一次盛大', () => {
    for (let i = 1; i < big.length; i++) {
      expect(spec(big[i]!).seconds, big[i]).toBeGreaterThan(spec(big[i - 1]!).seconds);
      expect(hit(big[i]!), big[i]).toBeGreaterThan(hit(big[i - 1]!));
    }
    for (let i = 1; i < evolves.length; i++) { expect(spec(evolves[i]!).seconds).toBeGreaterThan(spec(evolves[i - 1]!).seconds); expect(spec(evolves[i]!).effects!.length).toBeGreaterThan(spec(evolves[i - 1]!).effects!.length); }
  });
  it.each(big)('%s：蓄力時沒有撞擊的特效，命中的那一刻才炸開', action => {
    const count = (ms: number) => { const player = crab.make(); player.play(action); player.to(ms); return seen(player).length; }, at = hit(action) * 1000;
    expect(count(at + 260)).toBeGreaterThan(count(at - 60) + 5);
  });
  it('漲潮由低到高、漩渦先收緊再爆開、兩道巨浪從兩邊往中間撞', () => {
    const at = (action: string, t: number, art: string) => { const player = crab.make(), motion = player.motions.get(action)!; return motion.effects.map(effect => effect.at(t, player.posture())).filter(now => now?.art === art).map(now => now!); };
    const size = (list: readonly { s: number; sy: number }[]) => Math.max(...list.map(({ s, sy }) => s * sy));
    expect(size(at('surf', 1.44, 'peak')) * crab.show!.arts.peak!.size[1]).toBeGreaterThan(size(at('surf', 1.2, 'rise')) * crab.show!.arts.rise!.size[1] * 1.3);
    const wide = (t: number) => Math.max(...at('eddy', t, 'ring').map(({ s }) => s));
    expect(wide(2.14)).toBeLessThan(wide(1.8) * .7); expect(wide(2.34)).toBeGreaterThan(wide(2.14) * 1.5);
    const span = (t: number) => { const list = at('breaker', t, 'peak').map(({ x }) => x); expect(list).toHaveLength(2); return Math.abs(list[0]! - list[1]!); };
    expect(span(1.5)).toBeGreaterThan(1800); expect(span(2.6)).toBeLessThan(700);
  });
  it('特效只看動作的時間：倍速、逐格、隨便跳都一樣', () => {
    for (const action of [...big, ...evolves, 'defeat']) for (const share of [.5, .56, .62]) {
      const natural = crab.make(), fast = crab.make(), steps = crab.make();
      natural.play(action); natural.to(natural.length * share);
      steps.play(action); while (steps.now < steps.length * share) steps.advance(Math.min(7, steps.length * share - steps.now));
      fast.play(action, { ms: 900 }); fast.to(900 * share);
      const flat = (player: BossPlayer) => player.shows.flatMap(({ motion, t }) => motion.effects.filter(({ spec }) => !spec.on).map(effect => effect.at(t, player.posture())).filter(now => now).map(({ art, ...now }: any) => [art, ...Object.values(now as Record<string, number>).map(v => Math.round(v * 100) / 100)].join()));
      expect(flat(natural).length, action).toBeGreaterThan(0);
      expect(flat(steps), action).toEqual(flat(natural)); expect(flat(fast), action).toEqual(flat(natural));
    }
  });
  it('被打斷時浪花再花一點時間散掉，播完不留東西', () => {
    const player = crab.make();
    player.play('breaker'); player.to(2700);
    const before = seen(player).length;
    expect(before).toBeGreaterThan(10);
    player.play('hurt');
    expect(player.shows).toHaveLength(2);
    player.advance(130); expect(player.shows[0]!.gone).toBeCloseTo(.5, 5);
    player.advance(140); expect(player.shows).toHaveLength(1);
    player.advance(3000); expect(player.action).toBe('idle'); expect(seen(player)).toEqual([]);
    for (const action of big) { const it = crab.make(); it.play(action); it.advance(it.length + 1); expect(it.action).toBe('idle'); expect(seen(it), action).toEqual([]); }
  });
  it('連續被打斷時，還在散的大浪不會突然不見，網格也放得下', () => {
    const player = crab.make(), mesh = new EffectMesh(crab.show!, new Texture(), player, light());
    player.play('breaker'); player.to(2700);
    player.play('hurt'); player.advance(60);
    for (let i = 0; i < 3; i++) { player.play('hurt'); player.advance(40); }
    expect(player.shows[0]!.motion.id).toBe('breaker'); expect(player.shows.length).toBeLessThanOrEqual(3);
    player.play('idle'); expect(player.shows[0]!.motion.id).toBe('breaker');
    player.advance(300); expect(player.shows).toHaveLength(0);
    // 特效最多的動作連續打斷自己，也不會超出網格。
    for (const action of [...big, 'evolve-4', 'defeat']) { player.reset(); for (let i = 0; i < 4; i++) { player.play(action); player.advance(120); expect(() => mesh.draw(player, 1, 1, place, normal)).not.toThrow(); mesh.meshes.forEach(({ geometry }) => { expect(geometry.drawRange.count).toBeLessThanOrEqual(geometry.index!.count); }); } }
    mesh.dispose();
  });
  it('特效夾在首領前後：後面那層先畫、前面那層後畫，都在角色後面', () => {
    const player = crab.make(), mesh = new EffectMesh(crab.show!, new Texture(), player, light()), camera = new PerspectiveCamera(40, 16 / 9, .1, 200);
    camera.position.set(0, 3.2, 14); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
    player.play('evolve-4'); player.to(1700); mesh.draw(player, 1.7, 1, place, normal);
    expect(drawn(mesh).every(count => count > 0)).toBe(true);
    // 和 three 排透明物件的算法相同：外框中心投影後的深度，遠的先畫。立牌的中心在它的一半高。
    const depth = (x: number, y: number, z: number) => new Vector3(x, y, z).project(camera).z, own = depth(place.x, place.y + place.tall / 2, place.z);
    const [back, front] = mesh.meshes.map(({ position, geometry }) => { const at = geometry.boundingSphere!.center.clone().add(position); return depth(at.x, at.y, at.z); });
    expect(back).toBeGreaterThan(own); expect(front).toBeLessThan(own);
    for (const { position } of mesh.meshes) expect(position.z).toBeLessThan(-1);
    mesh.dispose();
  });
  it('簡化演出不畫強光，低畫質少畫點綴，命中的時刻不變', () => {
    const player = crab.make(), mesh = new EffectMesh(crab.show!, new Texture(), player, light()), sum = (mood: typeof normal) => { mesh.draw(player, 1, 1, place, mood); return drawn(mesh).reduce((a, b) => a + b, 0); };
    for (const action of [...big, ...evolves, 'defeat']) {
      const all = spec(action).effects!;
      expect(all.some(({ flash }) => flash) , `${action} 有強光`).toBe(action !== 'surf');
      expect(all.filter(({ extra }) => extra).length, `${action} 有點綴`).toBeGreaterThan(3);
      player.play(action);
      player.advance((action === 'defeat' || action.startsWith('evolve') ? spec(action).moments!.find(([, name]) => name === 'launch')![0] : hit(action)) * 1000 + 230);
      const full = sum(normal);
      if (action !== 'surf') expect(sum({ calm: true, low: false }), action).toBeLessThan(full);
      expect(sum({ calm: false, low: true }), action).toBeLessThan(full * .85);
    }
    mesh.dispose();
  });
  it('上場第一次畫就把特效送進顯示卡，之後沒有特效就不畫', () => {
    const player = crab.make(), mesh = new EffectMesh(crab.show!, new Texture(), player, light()), seen = () => mesh.meshes.map(({ visible }) => visible);
    mesh.draw(player, 0, 1, place, normal); expect(seen()).toEqual([true, true]); expect(drawn(mesh)).toEqual([0, 0]);
    for (const one of mesh.meshes) (one.onAfterRender as () => void)();
    mesh.draw(player, 0, 1, place, normal); expect(seen()).toEqual([false, false]);
  });
  it('收掉時特效的網格和材質都釋放', () => {
    const mesh = new EffectMesh(crab.show!, new Texture(), crab.make(), light()), gone: string[] = [];
    for (const { geometry } of mesh.meshes) geometry.addEventListener('dispose', () => { gone.push('網格'); });
    mesh.meshes[0]!.material.addEventListener('dispose', () => { gone.push('材質'); });
    mesh.dispose();
    expect(gone).toEqual(['網格', '材質', '網格'].sort((a, b) => a === '材質' ? 1 : b === '材質' ? -1 : 0));
    const it = boss(), calm = it.root.children[1] as typeof mesh.meshes[number], left: string[] = [];
    calm.geometry.addEventListener('dispose', () => { left.push('平靜'); }); calm.material.addEventListener('dispose', () => { left.push('平靜材質'); });
    it.dispose();
    expect(left).toEqual(['平靜', '平靜材質']);
  });

  it.each([1, 2, 3])('換階到第 %i 階：爆出來的那一刻才開始換，演完已經換好', to => {
    const it = boss(), action = `evolve-${to + 1}`, launch = spec(action).moments!.find(([, name]) => name === 'launch')![0] * 1000, share = (i: number) => forms(it)[i]!;
    it.form(to - 1); it.evolve(to);
    it.advance(launch - 20); expect(share(to - 1)).toBe(1); expect(share(to)).toBe(0);
    it.advance(700); expect(share(to)).toBe(1);
    it.advance(8000); expect(it.player.action).toBe('idle'); expect(forms(it).map(Math.round)).toEqual([0, 1, 2, 3].map(i => i === to ? 1 : 0));
    it.dispose();
  });
  it('換階演到一半被打斷，外觀還是會換完', () => {
    const it = boss();
    it.evolve(1); it.advance(300); it.play('hurt');
    expect(forms(it)[1]).toBe(0);
    it.advance(120); expect(forms(it)[1]).toBeGreaterThan(.2); expect(forms(it)[1]).toBeLessThan(.8);
    it.advance(200); expect(forms(it)).toEqual([0, 1, 0, 0]);
    expect(() => it.evolve(4)).toThrow(/第 4 階/);
    it.dispose();
  });
  it('換到一半就重設，外觀直接換完，之後不再變', () => {
    const it = boss();
    it.evolve(2); it.advance(300); it.reset(); expect(forms(it)).toEqual([0, 0, 1, 0]);
    it.play('claws'); it.advance(500); expect(forms(it)).toEqual([0, 0, 1, 0]);
    it.form(3, 400); it.advance(100); it.reset(); expect(forms(it)).toEqual([0, 0, 0, 1]);
    it.advance(100); expect(forms(it)).toEqual([0, 0, 0, 1]);
    it.dispose();
  });
  it('換階演到一半另外指定外觀，以後來的為準', () => {
    const it = boss();
    it.evolve(1); it.advance(1200); it.form(3, 300); it.advance(400);
    expect(forms(it)).toEqual([0, 0, 0, 1]);
    it.advance(6000); expect(forms(it)).toEqual([0, 0, 0, 1]);
    it.dispose();
  });
  it('從平靜接回待機時，掉在地上的尖刺不會倒著飛回身上', () => {
    const player = crab.make(), shed = () => player.posture().value('shed');
    player.play('defeat'); player.to(20_000); expect(shed()).toBe(9);
    player.play('idle'); expect(shed()).toBe(0); player.advance(100); expect(shed()).toBe(0);
  });
  it('下場或重設以後，查核心的位置回到胸口', () => {
    for (const after of ['leave', 'reset'] as const) {
      const it = boss(), chest = it.where('core');
      (it as unknown as { named: Map<string, { x: number; y: number }> }).named = new Map([['core', { x: 0, y: 0 }]]);
      expect(it.where('core').distanceTo(chest)).toBeGreaterThan(1);
      it[after](); expect(it.where('core').distanceTo(chest)).toBeLessThan(1e-9);
      it.dispose();
    }
  });
  it('被打倒後停在平靜待機：光熄掉、尖刺落光、水退掉，只剩平靜的樣子', () => {
    const it = boss(), { player } = it, value = (name: string) => player.posture().value(name), at = (name: string) => spec('defeat').moments!.find(([, moment]) => moment === name)![0] * 1000;
    const parts = it.root.children[0] as unknown as { geometry: { attributes: { cover: { array: Float32Array } } } }, calm = it.root.children[1]!, cover = () => Math.max(...parts.geometry.attributes.cover.array);
    it.form(3); it.play('defeat');
    it.advance(at('launch') - 60); expect(value('glow')).toBeGreaterThan(1); expect(calm.visible).toBe(false); expect(cover()).toBe(1);
    it.advance(at('land') + 700 - player.now); expect(value('glow')).toBeLessThan(-3); expect(value('tide')).toBeLessThan(.9);
    it.advance(20_000);
    expect(player.action).toBe('calm');
    expect([value('calm'), value('tide'), value('flare')]).toEqual([1, 0, 0]);
    expect(calm.visible).toBe(true); expect(cover()).toBe(0);
    it.play('idle'); it.advance(1000); expect(calm.visible).toBe(false); expect(cover()).toBe(1);
    it.dispose();
  });
  it('平靜時會呼吸、會眨眼，腳尖不動', () => {
    const it = boss(), calm = it.root.children[1] as unknown as { geometry: { attributes: { position: { array: Float32Array; count: number } } } }, { position } = calm.geometry.attributes;
    const [, top, , high] = crab.show!.calm!.rect, still = Float32Array.from(position.array), move = new Float32Array(position.count), lids = position.count - 8;
    it.play('calm'); it.advance(1000);
    for (let i = 0; i < 90; i++) { it.advance(66); for (let k = 0; k < position.count; k++) move[k] = Math.max(move[k]!, Math.abs(position.array[k * 3 + 1]! - still[k * 3 + 1]!)); }
    expect(position.array.every(Number.isFinite)).toBe(true);
    expect(Math.max(...move.slice(0, lids))).toBeGreaterThan(8);
    for (let k = 0; k < lids; k++) if (still[k * 3 + 1]! > top + high - 20) expect(move[k]).toBeLessThan(2);
    // 殼在呼吸，大鉗也跟著動，不是只有小鉗
    const most = (inside: (x: number, y: number) => boolean) => Math.max(...[...move.slice(0, lids)].filter((_, k) => inside(still[k * 3]!, still[k * 3 + 1]!)));
    expect(most((x, y) => y < 260)).toBeGreaterThan(8); expect(most((x, y) => x < 260 && y > 700)).toBeGreaterThan(2);
    expect(Math.max(...move.slice(lids))).toBeGreaterThan(30);
    it.dispose();
  });
  it('核心飛出來之後查得到它在哪裡', () => {
    const player = crab.make(), mesh = new EffectMesh(crab.show!, new Texture(), player, light());
    player.play('defeat'); player.to(1200); expect(mesh.draw(player, 1, 1, place, normal).has('core')).toBe(false);
    player.to(2600); const up = mesh.draw(player, 1, 1, place, normal).get('core')!;
    expect(up.y).toBeLessThan(player.posture().mark('core')[1] - 150);
    player.to(5700); expect(mesh.draw(player, 1, 1, place, normal).get('core')!.x).toBeLessThan(up.x - 300);
    mesh.dispose();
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
    ['特效超出長度', { effects: [{ art: 'star', layer: 'front', at: [0, 0], from: .8, seconds: .5 }] }, /第 1 個特效（star）.*超出動作長度/],
    ['特效跟著不存在的點', { effects: [{ art: 'star', layer: 'front', on: 'nose', at: [0, 0], from: 0, seconds: .5 }] }, /不存在的點「nose」/],
    ['特效沒有這個數值', { effects: [{ art: 'star', layer: 'front', at: [0, 0], from: 0, seconds: .5, keys: { size: [[0, 1]] } as never }] }, /沒有「size」/],
    ['換張沒從頭開始', { effects: [{ art: [[.1, 'rise']], layer: 'back', at: [0, 0], from: 0, seconds: .5 }] }, /從 0 秒開始/],
    ['換外觀超出長度', { morph: [.8, .5] }, /morph|外觀/],
    ['踩著地橫移', { keys: { 'near-1.x': [[0, 0], [.5, 40]] } }, /near-1 .*踩著地/],
  ])('%s', (_, spec, reason) => expect(act(spec)).toThrow(reason));
  it('抬著腳移動就可以', () => expect(act({ keys: { 'near-1.x': [[0, 0], [.5, 40]], 'near-1.y': [[0, 0], [.25, -30], [.5, 0]] } })).not.toThrow());
  it('接到不存在的動作、少了待機', () => {
    expect(() => new BossPlayer(crab.skeleton, { idle: crab.def.actions.idle!, bad: { name: '壞', seconds: 1, next: 'none', keys: {} } })).toThrow(/none/);
    expect(() => new BossPlayer(crab.skeleton, {})).toThrow(/idle/);
    expect(() => crab.make().play('none')).toThrow(/none/);
  });
  it('骨架用到不存在的零件', () => expect(() => new BossSkeleton(crab.layout, { ...crab.def.rig, eyes: ['eye-none'] })).toThrow(/eye-none/));
  it('用到圖集沒有的特效圖', () => {
    const player = new BossPlayer(crab.skeleton, { idle: { ...crab.def.actions.idle!, effects: [{ art: 'fire', layer: 'back', at: [0, 0], from: 0, seconds: 1 }] } });
    expect(() => new EffectMesh(crab.show!, new Texture(), player, {})).toThrow(/idle.*fire/);
  });
  it('特效資料缺東西時逐條列出', () => {
    const data = json('art/bosses/crab/show.json');
    delete data.pieces.peak.box; data.pieces.star.pivot = [2, 0]; delete data.calm.lids[1].radius;
    const list = showProblems('show.json', data, (path: string) => !path.endsWith('fx-core.png')).join('\n');
    expect(list).toMatch(/「peak」.*box/); expect(list).toMatch(/「star」.*pivot/); expect(list).toMatch(/第 2 個眼皮/); expect(list).toMatch(/找不到特效圖「core」/);
  });
  it('對位資料缺東西時逐條列出', () => {
    const files = { boss: 'boss.json', parts: 'parts.json', stages: 'stages.json' }, data = () => ({ boss: json('art/bosses/crab/boss.json'), parts: json('art/bosses/crab/parts.json'), stages: json('art/bosses/crab/stages.json') });
    const bad = data();
    delete bad.parts.parts[3].pivot; delete bad.boss.covers[0].feather; bad.stages.stages[1].behind[1].p = 'spike9'; bad.boss.extend.nothing = [[0, 0], [1, 1], [2, 2]];
    const list = bossProblems(files, bad).join('\n');
    expect(list).toMatch(/small-palm.*pivot/); expect(list).toMatch(/第 2 階.*spike9/); expect(list).toMatch(/nothing.*不是零件/); expect(list).toMatch(/shell-front.*feather/);
    expect(bossProblems(files, data(), (path: string) => !path.endsWith('body.png'))).toEqual([expect.stringMatching(/身體.*body\.png/)]);
  });
});
