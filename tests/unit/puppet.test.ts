import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actions } from '../../src/game/puppet/actions';
import { Action } from '../../src/game/puppet/action';
import { channels, instead, stance } from '../../src/game/puppet/pose';
import { acted, paced } from '../../src/game/puppet/manner';
import { Player, type PlayOptions } from '../../src/game/puppet/player';
import { roomFor } from '../../src/game/puppet/puppet';
import { bones, sharedRig } from '../../src/game/puppet/rig';
import { Skeleton, type Spot } from '../../src/game/puppet/skeleton';
import { hairSwing, mover, net } from '../../src/game/puppet/skins';
import type { HeadLayout, Moment, OutfitLayout, SwordArt } from '../../src/game/puppet/types';
// @ts-expect-error 素材工具是純 JavaScript，沒有型別
import { headProblems, outfitProblems, swordProblems } from '../../scripts/art/lib/check.mjs';
// @ts-expect-error 素材工具是純 JavaScript，沒有型別
import { cutHead } from '../../scripts/art/lib/cut.mjs';
// @ts-expect-error 素材工具是純 JavaScript，沒有型別
import { make } from '../../scripts/art/lib/img.mjs';

const json = <T = any>(file: string): T => JSON.parse(readFileSync(file, 'utf8'));
const list = (folder: string) => existsSync(folder) ? readdirSync(folder) : [];
const people = list('art/characters').filter(who => existsSync(`art/characters/${who}/puppet/head.json`));
const outfitFiles = people.flatMap(who => list(`art/characters/${who}/puppet/outfits`).map(file => ({ who, id: file.replace('.json', ''), file: `art/characters/${who}/puppet/outfits/${file}` })));
const swordFiles = [...list('art/characters/puppet/swords').map(file => ({ id: file.replace('.json', ''), file: `art/characters/puppet/swords/${file}` })),
  ...list('art/swords').map(id => ({ id, file: `art/swords/${id}/sword.json` })).filter(({ file }) => existsSync(file))];
const template = json('art/characters/puppet/template.json');
/** 每位角色都跑同一套檢查。loose 是最會飄的那條，hair 是掛在頭上的那條；短髮沒有綁起來的，兩條都看衣襬。 */
const cast = people.map(who => { const head = json<HeadLayout>(`src/assets/characters/${who}/layout.json`), skeleton = new Skeleton(head.grip, head.rig), hung = [...skeleton.chains.values()].filter(({ links }) => links > 4), hair = (hung.find(({ on }) => on === 'head') ?? hung[0]!).name; return { who, head, skeleton, hair, loose: hung.find(({ on }) => on === 'chest')?.name ?? hair }; });
const { skeleton } = cast.find(({ who }) => who === 'chidori')!;
const swords = list('src/assets/swords').map(id => json<{ sword: SwordArt }>(`src/assets/swords/${id}/asset.json`).sword);

type Shot = Record<string, Spot>;
const shot = (player: Player): Shot => { const p = player.posture(); return { ...p.bones(), ...Object.fromEntries([...player.drape(p)].map(([name, at]) => [name, [at.at(-2)!, at.at(-1)!] as Spot])) }; };
const apart = (a: Shot, b: Shot) => Math.max(...Object.keys(a).map(key => Math.hypot(a[key]![0] - b[key]![0], a[key]![1] - b[key]![1])));
/** 一段連續的出招：衝上去、連斬、跳回來。 */
const combo: [string, PlayOptions][] = [['dash', { move: 1180 }], ['slash', {}], ['chop', { ms: 260 }], ['slash', { ms: 420 }], ['back', { move: -1180 }]];
/** 前一個播完就接下一個。 */
const chain = (player: Player, rest: [string, PlayOptions][]): void => { const [next, ...more] = rest; if (next) player.play(next[0], { ...next[1], on: moment => { if (moment === 'end') chain(player, more); } }); };

describe('動作資料', () => {
  it('動作都在', () => expect([...actions.keys()]).toEqual(expect.arrayContaining(['idle', 'dash', 'slash', 'chop', 'heavy', 'back', 'guard', 'hurt', 'fall', 'skill', 'win', 'greet', 'forge'])));
  it('沒有任何衣服或劍的名字', () => {
    const words = [...outfitFiles, ...swordFiles].flatMap(({ id, file }) => [id, json(file).name as string]);
    expect(words.length).toBeGreaterThanOrEqual(10);
    for (const file of readdirSync('src/game/puppet/actions')) {
      const text = readFileSync('src/game/puppet/actions/' + file, 'utf8');
      for (const word of words) expect(text.includes(word), `${file} 出現「${word}」`).toBe(false);
    }
  });
  it('用到的骨頭都存在，數值名稱都有定義', () => {
    for (const { id, spec } of actions.values()) for (const name of Object.keys(spec.keys)) expect(bones, `${id} 的 ${name}`).toContain(channels[name as keyof typeof channels]);
    expect(Object.keys(channels).sort()).toEqual(Object.keys(stance).sort());
    expect(Object.keys(skeleton.bind.bones()).sort()).toEqual([...bones].sort());
  });
  it('寫錯數值名稱、時間沒有遞增、超出長度都會講清楚', () => {
    const make = (keys: object) => () => new Action('試', { name: '試', seconds: 1, keys });
    expect(make({ elbow: [[0, 1]] })).toThrow(/試：沒有「elbow」/);
    expect(make({ n1: [[.5, 1], [.4, 2]] })).toThrow(/n1 的時間沒有遞增/);
    expect(make({ n1: [[0, 1], [1.4, 2]] })).toThrow(/超出動作長度/);
    expect(() => new Action('試', { name: '試', seconds: 1, keys: {}, moments: [[1.2, 'hit']] })).toThrow(/事件 hit 的時間 1\.2 超出動作長度/);
  });
});

describe('素材與對位資料', () => {
  it('每份資料都齊全', () => {
    expect(people).toContain('chidori');
    for (const who of people) { const file = `art/characters/${who}/puppet/head.json`; expect(headProblems(file, json(file))).toEqual([]); }
    for (const { who, file } of outfitFiles) expect(outfitProblems(file, json(file), template, { rig: json(`art/characters/${who}/puppet/head.json`).rig })).toEqual([]);
    for (const { file } of swordFiles) expect(swordProblems(file, json(file))).toEqual([]);
  });
  it('缺圖、缺數值時說出缺什麼、在哪個檔案', () => {
    const { fit: { torso: _, ...fit }, ...rest } = json(outfitFiles[0]!.file);
    expect(outfitProblems('新衣.json', { ...rest, fit, parts: 'x.png', open: { ...rest.open, collar: undefined } }, template, { exists: (path: string) => path !== 'x.png' }))
      .toEqual([expect.stringMatching(/^新衣\.json：parts（零件圖）找不到圖檔 x\.png/), expect.stringMatching(/open 缺「collar」.*領口/), expect.stringMatching(/fit 缺「torso」（軀幹）/)]);
    const { grip: _g, glow: _w, ...blade } = json(swordFiles[0]!.file);
    expect(swordProblems('新劍.json', blade)).toEqual([expect.stringMatching(/新劍\.json：缺 grip（握點/), expect.stringMatching(/缺 glow/)]);
    const face = json('art/characters/chidori/puppet/head.json');
    expect(headProblems('頭.json', { ...face, hands: { ...face.hands, grip: undefined } }).join()).toMatch(/頭\.json：hands 缺「grip」/);
  });
  it('衣服的圖層名稱打錯時，做素材的時候就擋下來', () => {
    const { rig } = json('art/characters/homura/puppet/head.json'), suit = json('art/characters/homura/puppet/outfits/smith.json'), at = suit.layers.findIndex(({ slot }: { slot?: string }) => slot && slot !== 'body');
    const layers = suit.layers.map((layer: object, i: number) => i === at ? { ...layer, slot: 'coatf' } : layer);
    expect(outfitProblems('新衣.json', { ...suit, layers }, template, { rig })).toEqual([expect.stringMatching(/^新衣\.json：layers 的 slot「coatf」不是骨架裡的圖層/)]);
  });
  it('調整臉的顏色時，脖子一起調，下巴底下沒有色差', () => {
    const sheet = make(200, 200);
    for (let i = 0; i < sheet.d.length; i++) sheet.d[i] = [200, 160, 140, 255][i % 4]!;
    const head = { sheet: '頭', hair: [], hands: {}, face: { boxes: { normal: [0, 0, 200, 200] }, fit: [100, 100, 0, 1], tone: [1, 1.1, 1.2], eyes: { tilt: 0, list: [] }, neck: [[60, 120], [140, 120], [140, 190], [60, 190]] } };
    const cut = cutHead(head, () => sheet) as { slot: string; variant?: string; im: { d: ArrayLike<number> } }[], color = (at: number, slot: string, variant?: string) => { const { d } = cut.find(one => one.slot === slot && one.variant === variant)!.im; return [0, 1, 2].map(i => Math.round(d[at * 4 + i]!)); };
    expect(color(60 * 200 + 100, 'face', 'normal')).toEqual([200, 176, 168]);
    expect(color(160 * 200 + 100, 'neck')).toEqual([200, 176, 168]);
  });
  it('成品和資料對得上：每套衣服、每把劍都有做出來', () => {
    for (const { who, id } of outfitFiles) expect(json(`src/assets/characters/${who}-${id}/asset.json`).files.layout.file).toBe('layout.json');
    for (const { id } of swordFiles) expect(json(`src/assets/swords/${id}/asset.json`).sword.name).toBeTruthy();
  });
  it('握點在劍柄上，劍尖朝右，長度差不多', () => {
    expect(swords.length).toBeGreaterThanOrEqual(3);
    for (const { name, box: [x, y, w, h], tip, edge } of swords) {
      expect(x, name).toBeLessThan(-30); expect(y, name).toBeLessThan(0); expect(y + h, name).toBeGreaterThan(0);
      expect(edge, name).toBeGreaterThan(40); expect(tip[0], name).toBeGreaterThan(edge + 200); expect(tip[0], name).toBeLessThanOrEqual(x + w + 2);
      expect(Math.hypot(...tip), name).toBeGreaterThan(420); expect(Math.hypot(...tip), name).toBeLessThan(620);
    }
  });
  it('擺成母圖的姿勢時，每個零件都回到母圖上的位置', () => {
    for (const { who, id } of outfitFiles) for (const art of json<OutfitLayout>(`src/assets/characters/${who}-${id}/layout.json`).layers) {
      const { skeleton } = cast.find(one => one.who === who)!, posture = skeleton.bind, drape = new Map([...skeleton.chains].map(([name, { points }]) => [name, new Float64Array(points.flat())])), frame = { posture, drape, hair: 0 }, out: Spot = [0, 0];
      const mesh = net(art), move = mover(skeleton.rig.layers.find(({ slot }) => slot === art.slot)!, mesh, art, skeleton);
      for (let i = 0; i < mesh.x.length; i++) { move(frame, i, out); if (Math.hypot(out[0] - mesh.x[i]!, out[1] - mesh.y[i]!) > 1.5) throw Error(`${id} 的 ${art.slot} 在 ${mesh.x[i]},${mesh.y[i]} 跑到 ${out}`); }
    }
  });
});

describe('個性', () => {
  const plain = cast.find(({ who }) => who === 'chidori')!, heavy = cast.find(({ who }) => who === 'homura')!, manner = heavy.head.rig!.manner!;
  it('沒有設定個性的角色，每個動作每一刻都和動作資料一模一樣', () => {
    expect(plain.skeleton.rig.manner).toBeUndefined();
    for (const action of actions.values()) {
      const player = new Player(plain.skeleton);
      player.to(200); player.play(action.id);
      for (let t = 0; t <= action.seconds * 1000; t += 10) {
        const raw = action.sample(action.clock(t / 1000));
        expect(acted(action, action.clock(t / 1000)), `${action.id} ${t}`).toEqual(raw);
        expect(paced(action, t / 1000, 0)).toBe(t / 1000);
        player.to(200 + t);
        // 前 120 毫秒還在從待機接過來。
        if (t > 200 && player.action === action.id) for (const name of ['n1', 'n2', 'sw', 'spine', 'tw', 'head'] as const) expect(player.posture().pose[name], `${action.id} ${t} ${name}`).toBeCloseTo(raw[name], 9);
      }
    }
  });
  it('有個性也不改總長、每個時刻的時間，動作時間只會往前走', () => {
    for (const action of actions.values()) {
      const { seconds, moments = [], loop } = action.spec;
      const ends = [heavy, plain].map(({ skeleton }) => { const got: number[] = [], player = new Player(skeleton, (moment, _, at) => { if (moment === 'end') got.push(at); }); player.play(action.id); player.to(action.seconds * 1000 + 50); return got[0]; });
      if (!loop) { expect(ends[0], action.id).toBeCloseTo(action.seconds * 1000, 6); expect(ends[1], action.id).toBe(ends[0]); }
      expect(paced(action, 0, 1)).toBe(0); expect(paced(action, seconds, 1)).toBeCloseTo(seconds, 9);
      for (const [at, name] of moments) expect(paced(action, at, 1), `${action.id} 的 ${name}`).toBeCloseTo(at, 9);
      if (!loop) for (let t = 0, last = 0; t <= seconds; t += .002) { const now = paced(action, t, 1); expect(now, `${action.id} ${t}`).toBeGreaterThanOrEqual(last - 1e-9); last = now; }
    }
  });
  it('個性真的有作用：重心比較低、步伐比較寬、出力前後壓得比較深，跳得比較低', () => {
    const at = (id: string, t: number, on = true) => acted(actions.get(id)!, t, on ? manner : undefined);
    const idle = [at('idle', 0), at('idle', 0, false)] as const;
    expect(idle[0].y - idle[1].y).toBeGreaterThan(10); expect((idle[0].fx - idle[0].nx) - (idle[1].fx - idle[1].nx)).toBeGreaterThan(40);
    const deepest = (id: string, on: boolean, sign = 1) => { let most = -Infinity; for (let t = 0; t <= actions.get(id)!.spec.seconds; t += .01) most = Math.max(most, sign * at(id, t, on).y); return most; };
    for (const id of ['slash', 'chop', 'heavy', 'guard']) expect(deepest(id, true), id).toBeGreaterThan(deepest(id, false) + 20);
    expect(deepest('heavy', true, -1)).toBeLessThan(deepest('heavy', false, -1) - 5);
  });
  it('揮中的那一刻，手臂和劍的角度照動作資料，不受個性影響', () => {
    for (const action of actions.values()) for (const [at, name] of action.spec.moments ?? []) if (name === 'hit' || name === 'block') {
      const raw = action.sample(at), now = acted(action, at, manner);
      for (const channel of ['n1', 'n2', 'sw'] as const) expect(now[channel], `${action.id} 的 ${channel}`).toBeCloseTo(raw[channel], 9);
    }
  });
  it('動作檔不認得是誰在演', () => {
    const words = people.flatMap(who => [who, json(`art/characters/${who}/puppet/head.json`).name as string]);
    for (const file of readdirSync('src/game/puppet/actions')) { const text = readFileSync('src/game/puppet/actions/' + file, 'utf8'); for (const word of words) expect(text.includes(word), `${file} 出現「${word}」`).toBe(false); }
  });
});

describe('表情、手型和道具', () => {
  const drawn = (who: string) => new Set<string>(cast.find(one => one.who === who)!.head.layers.flatMap(({ variant }) => variant ?? []));
  it('動作用到的每一種，每位角色不是有畫，就是退得回有畫的那一張', () => {
    for (const { who } of cast) {
      const have = drawn(who);
      for (const { id, spec } of actions.values()) for (const [, name] of [...spec.face ?? [], ...spec.hand ?? []]) expect(have.has(name) || have.has(instead[name] ?? ''), `${who} 演 ${id} 要用「${name}」`).toBe(true);
    }
    for (const { who } of cast) for (const name of ['focus', 'palm']) expect(drawn(who), who).toContain(name);
    // 之後的角色沒補這幾張也能演：退回每個人一定有的臉和手。
    for (const name of ['focus', 'palm', 'tongs'] as const) expect(['normal', 'closed', 'shout', 'hurt', 'relax', 'claw', 'fist', 'vsign'], name).toContain(instead[name]);
  });
  it('有畫的道具都知道敲擊點在哪，而且不在劍的清單裡', () => {
    const { head } = cast.find(({ who }) => who === 'homura')!;
    expect(head.tools).toHaveProperty('hammer'); expect(drawn('homura')).toContain('hammer');
    for (const { who, head } of cast) for (const [name, [along]] of Object.entries(head.tools ?? {})) { expect(drawn(who)).toContain(name); expect(along, name).toBeGreaterThan(150); expect(list('src/assets/swords')).not.toContain(name); }
  });
});

describe.each(cast)('打鐵：$who', ({ who, head, skeleton }) => {
  const { rig } = skeleton, spot = head.tools?.hammer ?? [245, 40] as const;
  /** 三次敲到的那一刻，鎚子敲在哪裡（相對站的位置，往前、離地）。 */
  const strikes = (ms?: number, step = 1000 / 60, wait = 400) => {
    const got: Spot[] = [], player = new Player(skeleton);
    player.to(wait);
    player.play('forge', { ms, on: moment => { if (moment !== 'hit') return; const [x, y] = player.posture().onSword(...spot); got.push([x - rig.middle, rig.ground - y]); } });
    while (player.now < wait + 4000) player.advance(step);
    return { got, player };
  };
  it('敲三下都送事件，落點每次同一點，和每格多長、播多快、從哪裡接起都無關', () => {
    const { got } = strikes();
    expect(got).toHaveLength(3);
    for (const other of [got, strikes(undefined, 7).got, strikes(undefined, 90).got, strikes(2400).got, strikes(undefined, 16, 1310).got]) for (const one of other) expect(Math.hypot(one[0] - got[0]![0], one[1] - got[0]![1])).toBeLessThan(.5);
    // 落點在身體前面、大約腰的高度，搆得到。
    expect(got[0]![0]).toBeGreaterThan(350); expect(got[0]![0]).toBeLessThan(560); expect(got[0]![1]).toBeGreaterThan(480); expect(got[0]![1]).toBeLessThan(680);
  });
  it('每次都從頭上揮下來，敲到之前鎚頭不會低過落點', () => {
    const player = new Player(skeleton), hits: number[] = [], heights: [number, number][] = [], y = () => rig.ground - player.posture().onSword(...spot)[1];
    player.play('forge', { on: (moment, at) => { if (moment === 'hit') { hits.push(at); heights.push([at, y()]); } } });
    while (player.now < 2600) { player.advance(5); heights.push([player.now, y()]); }
    expect(hits).toHaveLength(3);
    hits.forEach((hit, i) => {
      const down = heights.find(([at]) => at === hit)![1], rise = heights.filter(([at]) => at > (i ? hits[i - 1]! : 100) + 150 && at < hit);
      for (const [at, height] of rise) expect(height, `第 ${Math.round(at)} 毫秒`).toBeGreaterThan(down - 8);
      expect(Math.max(...rise.map(([, height]) => height)) - down, `第 ${i + 1} 下的高度`).toBeGreaterThan(500);
    });
  });
  it('播完停在看成品的姿勢，不會自己跳回待機', () => {
    const { player } = strikes(), { pose } = player.posture(), { wristF, shoulderF } = player.posture().bones();
    expect(player.action).toBe('forge'); expect(pose.tool).toBe('hammer'); expect(pose.hand).toBe('tongs'); expect(pose.face).not.toBe('focus');
    expect(wristF![1]).toBeLessThan(shoulderF![1] + 120); expect(player.posture().onSword(...spot)[1], '鎚子放下了').toBeGreaterThan(rig.joint.hip[1]);
    console.log(who, '打鐵落點（像素，往前、離地）', strikes().got[0]!.map(v => v.toFixed(1)).join(' '), '2.4 公尺時', strikes().got[0]!.map(v => (v * 2.4 / rig.tall).toFixed(3)).join(' '));
  });
});

describe.each(cast)('播放：$who', ({ who, head, skeleton, hair, loose }) => {
  const { rig } = skeleton;
  it('同一時間得到同一個姿勢，和每格多長無關', () => {
    const run = (step: () => number, until = 2600) => { const player = new Player(skeleton); player.to(300); chain(player, combo); while (player.now < until) player.to(Math.min(until, player.now + step())); return shot(player); };
    const once = run(() => 1000 / 60);
    let seed = 5;
    for (const step of [() => 1000 / 144, () => 1000 / 24, () => 7 + (seed = seed * 16807 % 2147483647) % 90, () => 700]) expect(apart(once, run(step))).toBeLessThan(1e-6);
    expect(apart(once, run(() => 1000 / 60, 2550))).toBeGreaterThan(.1);
  });
  it('事件在指定長度下的正確時刻，各送一次', () => {
    const { seconds, moments } = actions.get('slash')!, heard = (ms: number, step: number) => {
      const got: [Moment, number][] = [], player = new Player(skeleton);
      player.to(100); player.play('slash', { ms, on: (moment, at) => got.push([moment, at]) });
      while (player.now < 2000) player.advance(step);
      return got;
    };
    for (const [ms, step] of [[seconds * 1000, 16], [200, 16], [900, 3], [300, 64], [300, 1900]] as const) {
      const got = heard(ms, step);
      expect(got.map(([name]) => name)).toEqual(['hit', 'recover', 'end']);
      got.forEach(([, at], i) => expect(at).toBeCloseTo(100 + moments[i]!.at / seconds * ms, 6));
      expect(got[2]![1]).toBeCloseTo(100 + ms, 6);
    }
  });
  it('每個動作寫的事件都照順序在正確的時刻送出，守住時送的是「擋到」不是「揮中」', () => {
    for (const { id, seconds, moments, spec } of actions.values()) if (!spec.loop) {
      const got: [Moment, number][] = [], player = new Player(skeleton);
      player.play(id, { ms: 800, on: (moment, at) => got.push([moment, at]) });
      while (player.now < 1000) player.advance(16);
      expect(got.map(([name]) => name), id).toEqual(moments.map(({ name }) => name));
      got.forEach(([, at], i) => expect(at, id).toBeCloseTo(moments[i]!.at / seconds * 800, 6));
    }
    const names = actions.get('guard')!.moments.map(({ name }) => name);
    expect(names).toContain('block'); expect(names).not.toContain('hit');
  });
  it('長度給 0 時立刻播完，事件一樣各送一次', () => {
    const got: Moment[] = [], player = new Player(skeleton);
    player.play('slash', { ms: 0, on: moment => got.push(moment) });
    player.advance(2);
    expect(got).toEqual(['hit', 'recover', 'end']);
  });
  it('在事件裡接下一個動作，跳一大步也從正確的時刻接起', () => {
    const got: string[] = [], player = new Player(skeleton, (moment, action, at) => { if (moment === 'end') got.push(`${action} ${Math.round(at)}`); });
    player.play('dash', { ms: 200, on: a => a === 'end' && player.play('slash', { ms: 300, on: b => b === 'end' && player.play('back', { ms: 500 }) }) });
    player.to(3000);
    expect(got).toEqual(['dash 200', 'slash 500', 'back 1000']);
    expect(player.action).toBe('idle');
  });
  it('命中停頓時劍幾乎不動，總長度仍照指定', () => {
    const player = new Player(skeleton);
    let hit = 0;
    player.play('chop', { ms: 1000, on: (moment, at) => { if (moment === 'hit') hit = at; } });
    player.to(400);
    const angle = (ms: number) => player.posture(player.now - ms).pose.sw;
    expect(Math.abs(angle(hit + 100) - angle(hit))).toBeLessThan(8);
    expect(Math.abs(angle(hit) - angle(hit - 50))).toBeGreaterThan(40);
  });

  const planted = (player: Player, check: (foot: string, moved: number) => void, until: number, step = 4) => {
    let last = player.posture();
    while (player.now < until) {
      player.advance(step);
      const now = player.posture();
      for (const [foot, y] of [['footN', 'ny'], ['footF', 'fy']] as const) if (Math.abs(now.pose[y]) < 1e-6 && Math.abs(last.pose[y]) < 1e-6) check(foot, Math.hypot(now[foot].at[0] - last[foot].at[0], now[foot].at[1] - last[foot].at[1]));
      last = now;
    }
  };
  it.each([600, 1180, 2600])('踩在地上的腳不滑（移動 %i 像素）', move => {
    const player = new Player(skeleton);
    let count = 0;
    chain(player, [['dash', { move, ms: 330 }], ['slash', {}], ['chop', {}], ['slash', {}], ['heavy', {}], ['back', { move: -move }]]);
    planted(player, (foot, moved) => { count++; expect(moved, `${foot} 在 ${player.now} 毫秒（${player.action}）`).toBeLessThan(.6); }, 5200);
    expect(count).toBeGreaterThan(800);
    expect(player.action).toBe('idle');
    expect(player.travel).toBeCloseTo(0, 6);
  });
  it('每個動作單獨播完再接回待機，踩在地上的腳都不滑', () => {
    for (const id of actions.keys()) {
      const player = new Player(skeleton);
      player.to(300); player.play(id, { move: id === 'dash' ? 900 : id === 'back' ? -900 : 0, on: moment => { if (moment === 'end' && !actions.get(id)!.spec.next) player.play('idle'); } });
      planted(player, (foot, moved) => expect(moved, `${id} 的 ${foot} 在 ${player.now} 毫秒`).toBeLessThan(.6), 300 + player.length + 900);
    }
  });
  it('技能是平的一刀：出劍時劍尖上下的幅度遠小於往前掃的幅度，揮中時劍往前伸直', () => {
    const span = (id: string) => {
      const player = new Player(skeleton), { spec, moments } = actions.get(id)!, [from, to] = spec.swings![0]!, x: number[] = [], y: number[] = [];
      player.play(id);
      for (let t = from * 1000; t <= to * 1000; t += 2) { player.to(t); const [tx, ty] = player.posture().onSword(500); x.push(tx); y.push(ty); }
      player.reset(); player.play(id); player.to(moments.find(({ name }) => name === 'hit')!.at * 1000);
      return { flat: (Math.max(...y) - Math.min(...y)) / (Math.max(...x) - Math.min(...x)), sword: player.posture().pose.sw };
    };
    const { flat, sword } = span('skill');
    expect(flat).toBeLessThan(.5); expect(Math.abs(sword)).toBeLessThan(15);
    for (const id of ['slash', 'chop', 'heavy']) expect(span(id).flat, id).toBeGreaterThan(flat * 1.4);
  });
  it('倒下後停在最後的姿勢，衣物仍在擺動，之後平順站回待機', () => {
    const player = new Player(skeleton), ends: string[] = [], bones = () => player.posture().bones(), far = (a: Shot, b: Shot, names = Object.keys(a)) => Math.max(...names.map(name => Math.hypot(a[name]![0] - b[name]![0], a[name]![1] - b[name]![1])));
    player.play('fall', { on: moment => ends.push(moment) });
    const total = player.length;
    player.to(total);
    const down = bones();
    // 單膝跪地：近側膝蓋貼近地面，遠側膝蓋明顯比較高，劍尖撐在地上。
    expect(rig.ground - down.kneeN[1]).toBeLessThan(90);
    expect(rig.ground - down.kneeF[1]).toBeGreaterThan(200);
    for (const { name, tip } of swords) expect(Math.abs(player.posture().onSword(tip[0], tip[1])[1] - rig.ground), name).toBeLessThan(30);
    let low = Infinity, high = -Infinity;
    for (let t = total; t < total + 3000; t += 20) {
      player.to(t);
      expect(far(down, bones()), `${t} 毫秒`).toBeLessThan(12); // 只剩呼吸
      const y = player.drape().get(loose)!.at(-1)!; low = Math.min(low, y); high = Math.max(high, y);
    }
    expect(player.action).toBe('fall'); expect(ends.filter(name => name === 'end')).toHaveLength(1);
    expect(high - low).toBeGreaterThan(8);
    // 站起來要花一段看得見的時間，途中每毫秒都不突跳。
    player.play('idle');
    expect(far(down, bones())).toBeLessThan(12);
    let last = shot(player);
    const up = player.now;
    while (player.now < up + 700) { player.advance(2); const now = shot(player); expect(apart(last, now), `站起來 ${player.now - up} 毫秒`).toBeLessThan(12); last = now; if (Math.abs(player.now - up - 150) < 1) expect(player.posture().pose.y).toBeGreaterThan(200); }
    const idle = new Player(skeleton); idle.play('idle'); idle.to(700);
    // 呼吸看的是同一個動作播了多久，所以兩邊完全一樣。
    expect(far(bones(), idle.posture().bones())).toBeLessThan(.01);
  });
  it('勝利後停在比 V 的姿勢呼吸、眨眼，圍巾或馬尾仍在飄，之後平順接回待機', () => {
    const player = new Player(skeleton), ends: string[] = [], bones = () => player.posture().bones();
    player.play('win', { on: moment => ends.push(moment) });
    const total = player.length, faces = new Set<string>();
    player.to(total);
    const pose = bones();
    let low = Infinity, high = -Infinity;
    for (let t = total; t < total + 5000; t += 20) {
      player.to(t);
      const now = player.posture(), y = player.drape().get(loose)!.at(-1)!;
      expect(apart(pose, now.bones()), `${t} 毫秒`).toBeLessThan(12); // 只剩呼吸
      expect(now.pose.hand).toBe('vsign'); faces.add(now.pose.face); low = Math.min(low, y); high = Math.max(high, y);
    }
    expect(player.action).toBe('win'); expect(ends.filter(name => name === 'end')).toHaveLength(1);
    expect(faces).toEqual(new Set(['normal', 'half', 'closed'])); expect(high - low).toBeGreaterThan(8);
    player.play('idle');
    const start = player.now;
    let last = shot(player);
    expect(apart(pose, bones())).toBeLessThan(12);
    while (player.now < start + 800) {
      player.advance(2);
      const now = shot(player), posture = player.posture();
      expect(apart(last, now), `接回待機 ${player.now - start} 毫秒`).toBeLessThan(12); last = now;
      // 劍照原路轉下來，不會朝上掃過臉。
      if (posture.onSword(500)[1] < posture.neck[1]) expect(Math.abs(posture.onSword(500)[0] - posture.neck[0]), `${player.now - start} 毫秒的劍尖`).toBeGreaterThan(100);
    }
    const idle = new Player(skeleton); idle.play('idle'); idle.to(800);
    expect(apart(bones(), idle.posture().bones())).toBeLessThan(.01);
  });
  it('從勝利或倒下接回待機的途中又換動作，還是慢慢接、劍照原路轉', () => {
    // 每 2 毫秒最多動多少。途中多繞一次待機，不該比直接換動作快。
    const rush = (first: string, wait: number) => {
      const player = new Player(skeleton);
      player.play(first); player.to(player.length + 400);
      if (wait) { player.play('idle'); player.advance(wait); }
      player.play('hurt');
      let last = shot(player), most = 0, face = Infinity;
      for (const end = player.now + 400; player.now < end;) {
        player.advance(2);
        const now = shot(player), posture = player.posture(), [x, y] = posture.onSword(500);
        most = Math.max(most, apart(last, now)); last = now;
        if (y < posture.neck[1]) face = Math.min(face, Math.abs(x - posture.neck[0]));
      }
      return { most, face };
    };
    for (const first of ['win', 'fall']) for (const wait of [20, 50, 120]) expect(rush(first, wait).most, `${first} 接到一半 ${wait} 毫秒`).toBeLessThan(rush(first, 0).most * 1.25);
    for (const wait of [0, 20, 50, 120]) expect(rush('win', wait).face, `勝利後 ${wait} 毫秒的劍尖`).toBeGreaterThan(100);
  });
  it('從勝利或倒下直接守住，擋到的那一刻劍已經擺好', () => {
    const block = (first?: string) => {
      const player = new Player(skeleton);
      if (first) { player.play(first); player.to(player.length + 400); }
      let sword = NaN;
      player.play('guard', { on: moment => { if (moment === 'block') sword = player.posture().pose.sw; } });
      player.advance(400);
      return sword;
    };
    // 轉了整圈也算同一個角度。
    for (const first of ['win', 'fall']) expect(Math.abs(((block(first) - block()) % 360 + 540) % 360 - 180), first).toBeLessThan(2);
  });
  it('指定長度的勝利播完後，眨眼還是正常快慢', () => {
    for (const ms of [undefined, 300, 6500]) {
      const player = new Player(skeleton), shut: number[] = [];
      player.play('win', { ms });
      const total = player.length;
      for (let t = total + 10; t < total + 4000; t += 5) { player.to(t); if (player.posture().pose.face === 'closed') shut.push(t - total); }
      expect(shut.length * 5, `長度 ${ms ?? '自然'}`).toBeLessThan(100 * 2); expect(shut[0], `長度 ${ms ?? '自然'}`).toBeCloseTo(1345, -2);
    }
  });
  it('隨時打斷換動作：那一刻姿勢不變，接下來每毫秒的位移有上限，腳也不滑', () => {
    let seed = 11;
    const random = (n: number) => (seed = seed * 16807 % 2147483647) % n, ids = [...actions.keys()], player = new Player(skeleton);
    const options = (id: string) => ({ move: id === 'dash' ? 900 : id === 'back' ? -900 : 0 });
    // 每個動作自己最快的時候，2 毫秒內動多少。
    const own = new Map(ids.map(id => { const alone = new Player(skeleton); alone.to(500); alone.play(id, options(id)); let last = shot(alone), most = 0; while (alone.now < 500 + alone.length && alone.action === id && alone.now < 4000) { alone.advance(2); const now = shot(alone); most = Math.max(most, apart(last, now)); last = now; } return [id, most]; }));
    for (let round = 0; round < 60; round++) {
      player.advance(20 + random(500));
      const before = shot(player), id = ids[random(ids.length)]!;
      player.play(id, options(id));
      expect(apart(before, shot(player)), `切到 ${id}`).toBeLessThan(.01);
      let last = before;
      for (let i = 0; i < 40; i++) { player.advance(2); const now = shot(player), most = apart(last, now); expect(most, `${id} 開始後 ${i * 2} 毫秒`).toBeLessThan(own.get(id)! + 45); last = now; }
      planted(player, (foot, moved) => expect(moved, `第 ${round} 次換到 ${id}，${foot}`).toBeLessThan(.6), player.now + 80);
    }
  });
  it('握劍的手臂不會蓋住臉：會經過臉的時候畫在後面，前後換邊時手臂離臉還有一段距離', () => {
    const near = (p: Spot, a: Spot, b: Spot) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k); };
    // 臉的中心，照每個人的臉實際貼在哪裡量。
    const { rect: [fx, fy, fw, fh], map: [a, b, c, d, e, f] } = head.layers.find(({ slot }) => slot === 'face')! as unknown as { rect: [number, number, number, number]; map: [number, number, number, number, number, number] };
    const mx = fx + fw / 2, my = fy + fh / 2, middle: Spot = [a * mx + c * my + e + 30, b * mx + d * my + f + 19];
    let hidden = 0;
    for (const ids of [...[...actions.keys()].filter(id => id !== 'chop').map(id => [id]), ['slash', 'chop'], ['dash', 'slash', 'back']]) {
      const player = new Player(skeleton), face: Spot = [0, 0];
      let total = 0;
      for (const id of ids) total += actions.get(id)!.seconds * 1000;
      chain(player, ids.map(id => [id, {}]));
      for (let t = 0; t < total; t += 2) {
        player.to(t);
        const now = player.posture(), { armN: { root, joint, end }, grip, pose: { tuck } } = now, what = `${ids} 第 ${t} 毫秒`;
        now.head(middle[0], middle[1], face);
        const far = Math.min(near(face, root, joint), near(face, joint, end), near(face, end, grip));
        if (tuck < 1) expect(far, what).toBeGreaterThan(tuck > .1 ? 60 : 80); else if (far < 60) hidden++;
        expect(now.pose.behind, what).toBe(false);
      }
    }
    // 真的有經過臉，這項檢查才有意義。
    expect(hidden).toBeGreaterThan(20);
  });
  it('港口互動：空著的手舉過下巴左右揮兩下以上，劍一直朝下，播完回待機', () => {
    const player = new Player(skeleton), hand: number[] = [];
    player.play('greet');
    expect(player.length).toBeGreaterThanOrEqual(1400); expect(player.length).toBeLessThanOrEqual(1800);
    for (let t = 400; t <= 1120; t += 10) {
      player.to(t);
      const now = player.posture(), { wristF, sword, neck, footN } = { ...now.bones(), neck: now.neck, footN: now.footN.at };
      hand.push(wristF![0] - now.neck[0]);
      expect(wristF![1], `${t} 毫秒的手`).toBeLessThan(neck[1]); expect(wristF![0] - neck[0], `${t} 毫秒的手離臉`).toBeGreaterThan(200);
      expect(sword![1], `${t} 毫秒的劍尖`).toBeGreaterThan(now.hip[1] + 200); expect(sword![1], `${t} 毫秒的劍尖`).toBeLessThan(footN[1]);
    }
    // 左右換方向的次數：每揮一下來回各一次。
    const turns = hand.filter((x, i) => i > 0 && i < hand.length - 1 && (x - hand[i - 1]!) * (hand[i + 1]! - x) < 0).length;
    expect(turns).toBeGreaterThanOrEqual(3); expect(Math.max(...hand) - Math.min(...hand)).toBeGreaterThan(90);
    player.advance(1000);
    expect(player.action).toBe('idle');
  });
  it('低下頭時綁起來的頭髮垂著，不會往上翹', () => {
    const player = new Player(skeleton);
    player.play('fall');
    for (const wait of [0, 500, 3000]) { player.to(player.length + wait); const braid = player.drape().get(hair)!; expect(braid.at(-1)! - braid[1]!, `停住 ${wait} 毫秒`).toBeGreaterThan(-60); }
  });
  it('往前踢腿時，衣襬被大腿帶著走，不會垂到兩腿中間', () => {
    const player = new Player(skeleton);
    // 膝蓋和衣襬尾端在母圖上本來就差多少，每套衣服不同；看的是動起來多差了多少。
    let behind = -Infinity;
    const drawn = skeleton.bind.legF.joint[0] - skeleton.chains.get('coatF')!.points.at(-1)![0];
    player.play('dash', { move: 1180 });
    for (let t = 210; t <= 330; t += 5) { player.to(t); behind = Math.max(behind, player.posture().legF.joint[0] - player.drape().get('coatF')!.at(-2)!); }
    expect(behind - drawn).toBeLessThan(135);
  });
  it('手腕不會折得太過', () => {
    for (const id of actions.keys()) {
      const player = new Player(skeleton), end = actions.get(id)!.seconds * 1000;
      player.play(id);
      for (let t = 125; t < end; t += 5) { player.to(t); expect(Math.abs(player.posture().wrist), `${id} 第 ${t} 毫秒`).toBeLessThan(66); }
    }
  });
  it('重新開始後，同一刻的姿勢和衣物都一樣', () => {
    const player = new Player(skeleton), at = (ms: number) => { player.reset(); player.play('slash'); player.advance(ms); return shot(player); };
    const first = at(100);
    player.advance(1234);
    expect(apart(first, at(100))).toBeLessThan(1e-6);
  });
  it('循環動作寫了事件時刻會被擋下來', () => {
    expect(() => new Action('試', { name: '試', seconds: 1, loop: true, keys: {}, moments: [[.5, 'step']] })).toThrow(/循環/);
  });
  it('減輕擺動時幅度變小，切換的那一刻不跳', () => {
    const swing = (sway: number) => { const player = new Player(skeleton); player.sway = sway; let low = Infinity, high = -Infinity; for (let t = 0; t < 4800; t += 20) { player.to(t); const p = player.drape().get(loose)!, y = p.at(-1)! - p[1]!; low = Math.min(low, y); high = Math.max(high, y); } return high - low; };
    expect(swing(.35)).toBeLessThan(swing(1) * .8);
    const player = new Player(skeleton);
    player.to(1000);
    const before = shot(player);
    player.sway = .35; player.advance(.01);
    expect(apart(before, shot(player))).toBeLessThan(12);
  });
  it('所有動作和劍都裝得進角色的畫布', () => {
    const tall = rig.tall, room = [0, 0, 0, 0], layers = [...head.layers, ...outfitFiles.filter(one => one.who === who).flatMap(({ id }) => json<OutfitLayout>(`src/assets/characters/${who}-${id}/layout.json`).layers), ...swords.map(({ box }) => ({ slot: 'sword', rect: box, at: [0, 0, 1, 1] as const, grid: 4000, cells: [[-1, -1, 0], [0, -1, 0]] as const }))];
    const meshes = layers.map(art => { const mesh = net(art); return { n: mesh.x.length, move: mover(rig.layers.find(({ slot }) => slot === art.slot)!, mesh, art, skeleton) }; }), out: Spot = [0, 0];
    for (const id of actions.keys()) {
      const player = new Player(skeleton);
      player.play(id, { move: id === 'back' ? -1600 : id === 'dash' ? 1600 : 0 });
      for (let t = 0; t < actions.get(id)!.seconds * 1000; t += 24) {
        player.to(t);
        const posture = player.posture(), drape = player.drape(posture), frame = { posture, drape, hair: hairSwing(posture, drape) };
        for (const { n, move } of meshes) for (let i = 0; i < n; i += n < 20 ? 1 : 3) { // 劍只有九個點，跳著量會漏掉劍尖
          move(frame, i, out);
          const x = (out[0] - rig.middle - posture.root) / tall, y = (rig.ground - out[1]) / tall;
          room[0] = Math.min(room[0]!, x); room[1] = Math.max(room[1]!, x); room[2] = Math.min(room[2]!, y); room[3] = Math.max(room[3]!, y);
        }
      }
    }
    const [left, right, low, high] = room as [number, number, number, number];
    console.log(who, '動作範圍（身高 1）', room.map(v => v.toFixed(3)).join(' '));
    expect(Math.max(-left, right)).toBeLessThan(roomFor.width / 2);
    expect(-low).toBeLessThan(roomFor.height * roomFor.foot);
    expect(high).toBeLessThan(roomFor.height * (1 - roomFor.foot));
  });
});
