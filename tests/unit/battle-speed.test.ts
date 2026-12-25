import { expect, test } from 'vitest';
import { type Command, createBattle } from '../../src/game/core';
import { BattleSession } from '../../src/game/battle/session';
import { tutorialSetup } from '../../src/game/tutorial/setup';
import { defaultSetup } from '../../src/game/battle/request';

type Timed = { at: number; command: Command };
/** 每一格過幾毫秒的畫面時間。長短不一，才像真的手機。 */
const frames = [16, 17, 16, 33, 16, 50, 17];
/** 玩家多久看一次有沒有事可做（規則時間，毫秒）。 */
const pace = 640;

/** 玩家現在會按什麼：能下一波就下一波，不然配連數最多的一對，沒得配就收招。 */
function decide({ battle }: BattleSession): Command | null {
  const open = (command: Command) => battle.refusal(command) === null;
  if (open({ kind: 'next' })) return { kind: 'next' };
  if (open({ kind: 'keep-aid' })) return { kind: 'keep-aid' };
  if (battle.refusal({ kind: 'pair', seat: 0, indices: [] }) === 'pick-two') {
    const pairs = battle.state().rows[0]!.hand.flatMap((_, i) => battle.previewPartners(0, i).map(({ index, chain, outside }) => ({ indices: [i, index], chain, outside })));
    const best = pairs.sort((a, b) => b.chain - a.chain || a.outside - b.outside || a.indices[0]! - b.indices[0]! || a.indices[1]! - b.indices[1]!)[0];
    if (best) return { kind: 'pair', seat: 0, indices: best.indices };
  }
  for (const kind of ['ward', 'finish', 'settle'] as const) if (open({ kind, seat: 0 })) return { kind, seat: 0 };
  return null;
}

/** 打一場。沒給 script 就當場決定並記下來，有給就在同樣的規則時間送出同樣的指令。 */
function play(setup: Parameters<typeof createBattle>[0], speedAt: (frame: number) => number, script?: readonly Timed[]) {
  const battle = createBattle({ ...setup, freeControl: true }), session = new BattleSession(battle);
  const sent: Timed[] = [], cues: unknown[] = [];
  let frame = 0, last = '';
  session.on(cue => {
    cues.push(structuredClone(cue));
    // 發牌的時間不算規則時間，倍速也不影響戰況。
    if (cue.kind === 'wave') session.resume('cast');
    if (cue.kind === 'end') last = cue.entry.report.won ? 'won' : cue.entry.report.dead ? 'dead' : '';
  });
  session.start();
  for (let i = 0; !last && i < 4000; i++) {
    const at = script ? script[i]?.at ?? Infinity : (i + 1) * pace;
    while (!last && battle.time < at && frame < 200_000) {
      session.speed = speedAt(frame);
      // 這一格會跨過要下指令的那一刻，就剛好停在那裡。
      session.tick(Math.min(frames[frame++ % frames.length]!, (at - battle.time) / session.speed));
    }
    if (last) break;
    expect(battle.time).toBe(at);
    const command = script ? script[i]!.command : decide(session);
    if (!command) continue;
    expect(session.command(command)).toBe(true);
    sent.push({ at, command });
  }
  return { sent, cues, last, frame, state: battle.state(), shown: session.shown };
}

test.each([
  ['教學戰', tutorialSetup(), 'won'],
  ['四人打巨蟹', { ...defaultSetup, seed: 242 }, 'won'],
  ['四人打蝕日魔狼', { ...defaultSetup, boss: 'eclipse' as const, seed: 7 }, 'dead'],
] as const)('%s：同樣的操作，1 倍和 2 倍速打完，每一步和結果都相同', { timeout: 30_000 }, (_, setup, ending) => {
  const slow = play(setup, () => 1), fast = play(setup, () => 2, slow.sent), mixed = play(setup, frame => frame % 90 < 40 ? 2 : 1, slow.sent);
  expect(slow.last).not.toBe('');
  if (ending) expect(slow.last).toBe(ending);
  expect(slow.sent.length).toBeGreaterThan(5);
  // 真的比較快打完。
  expect(fast.frame).toBeLessThan(slow.frame * .7);
  for (const other of [fast, mixed]) {
    expect(other.last).toBe(slow.last);
    expect(other.sent).toEqual(slow.sent);
    expect(other.cues).toEqual(slow.cues);
    expect(other.state).toEqual(slow.state);
    expect(other.shown).toEqual(slow.shown);
  }
});
