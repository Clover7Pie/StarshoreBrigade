import { beforeAll, describe, expect, test, vi } from 'vitest';
import * as core from '../../src/game/core/index.ts';
import { tutorialSetup } from '../../src/game/tutorial/setup.ts';
import { cascade, swords } from '../../src/hunt/rules.ts';
import { casual, cpuStyles, endurance, hesitant, judge, lasts, latest, newcomer, play } from '../../scripts/hunt-simulation/tutorial-pilots.mjs';

// 每條都模擬幾十到幾百場，電腦忙時會超過預設的 5 秒。
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

// 教學戰用固定種子。這裡失敗代表規則改到了這一場，要用 scripts/hunt-simulation/tutorial.mjs 重挑一個。
const setup = tutorialSetup();
let found;
beforeAll(() => { found = judge(core, { cascade, swords }, setup.seed); });

test('挑種子時打的那一場，就是新玩家真的會打的第一戰', () => {
  const plain = ({ boss, seed, autoFollow, seats }) => ({ boss, seed, autoFollow, seats: seats.map(({ hero, weapon, passive, style, cpu }) => ({ hero, weapon, passive: passive ?? null, style, cpu: !!cpu })) });
  expect(plain(setup)).toEqual(plain(newcomer(setup.seed)));
});

describe('選定的種子', () => {
  test('整體條件都過', () => expect(found).not.toBeNull());
  test('開場就有一對打出 4 連以上：同一排、不在頭尾、隔得不遠，一樣多連的最多再一對', () => {
    const { chain, sameRow, inner, clear, ties, span } = found.hand;
    expect(chain).toBeGreaterThanOrEqual(4);
    expect({ sameRow, inner, clear }).toEqual({ sameRow: true, inner: true, clear: true });
    expect(ties).toBeLessThanOrEqual(1);
    expect(span).toBeLessThanOrEqual(3);
  });
  test('照引導打，第一波第二對還是一樣的兩張，打完就全部進框，不會受傷', () => {
    expect(found.hand.next).toMatchObject({ outside: 0, alike: true });
    for (const game of found.learners) expect(game.health[0]).toBe(12);
  });
  test('四種作戰風格代打都打贏，沒有人倒下；照引導打也贏', () => {
    expect(found.styled).toHaveLength(cpuStyles.length);
    expect(found.led).toHaveLength(cpuStyles.length);
    for (const game of [...found.styled, ...found.led, ...found.learners]) expect(game).toMatchObject({ won: true, fallen: false });
  });
  test('動手快慢不同，隊友的先後跟著變，照引導打還是都贏，第一波不受傷，充能滿、換階都遇得到', () => {
    for (let roll = 0; roll < 60; roll++) {
      const game = play(core, { cascade, swords }, newcomer(setup.seed), hesitant({ cascade, swords }, newcomer(setup.seed), roll, roll % 10 / 10));
      expect(game).toMatchObject({ won: true, fallen: false, met: { charge: expect.any(Number), evolve: expect.any(Number) } });
      expect(game.health[0]).toBe(12);
    }
  });
  // 真人每一步想的時間不一樣，也會照引導把唯一一次援護拿去幫焰華。strict 是只做教過的事，另一種偶爾忘記或亂用。
  test.each([[true, 60], [false, 57]])('像真人一樣邊想邊打，照引導幫焰華斬牌（只做教過的：%s），60 場至少贏 %i 場', (strict, least) => {
    const games = Array.from({ length: 60 }, (_, roll) => play(core, { cascade, swords }, newcomer(setup.seed), casual({ cascade, swords }, newcomer(setup.seed), roll, strict)));
    expect(games.filter(game => game.won).length).toBeGreaterThanOrEqual(least);
    for (const game of games) expect(game.health[0]).toBe(12);
  });
  // 真人一定會點錯或自己想選別對，第一戰要容得下。
  test.each([[.1, 180], [.2, 155]])('每一對有 %f 的機會亂選，200 場至少贏 %i 場', (slip, least) => {
    let won = 0;
    for (let roll = 0; roll < 200; roll++) won += play(core, { cascade, swords }, newcomer(setup.seed), casual({ cascade, swords }, newcomer(setup.seed), roll, roll % 2 === 0, slip)).won;
    expect(won).toBeGreaterThanOrEqual(least);
  });
  test('完全亂點也要到第三波以後才倒', () => expect(endurance(found.mashed).earliest).toBeGreaterThanOrEqual(lasts));
  test('充能滿、換階一定遇得到，而且不擠在第一波；援護、護符守得住就用不到，之後的討伐再教', () => {
    const { charge, evolve } = latest(found.learners);
    for (const wave of [charge, evolve]) expect(wave).toBeLessThanOrEqual(3);
    for (const game of found.learners) for (const wave of Object.values(game.met)) expect(wave).toBeGreaterThan(1);
  });
});
