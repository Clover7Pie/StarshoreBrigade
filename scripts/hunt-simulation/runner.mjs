import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { createContext, Script } from 'node:vm';
import { build } from 'vite';
import { simulationGlobals, virtualClock } from './host.mjs';
import { simulationRandom } from './random.mjs';

const enginePath = 'src/hunt/battle.js';

async function compile(entry, name) {
  const result = await build({
    configFile: false, mode: 'hunt-simulation', logLevel: 'error',
    build: { write: false, lib: { entry: resolve(entry), formats: ['iife'], name } },
  });
  const bundle = result[0].output.find(chunk => chunk.type === 'chunk' && chunk.isEntry);
  if (!bundle) throw Error('模擬腳本未產生');
  return bundle.code;
}

export async function buildSimulation() {
  const [logic, catalogCode] = await Promise.all([
    compile(enginePath, 'HuntLogic'),
    compile('tests/simulation/catalog.ts', 'HuntCatalog'),
  ]);
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  return { logic, catalogCode, revision };
}

export async function createSimulator(compiled) {
  const { logic, catalogCode, revision } = compiled ?? await buildSimulation();
  const context = createContext();
  new Script(catalogCode, { filename: 'hunt-catalog.js' }).runInContext(context);
  const catalog = context.HuntCatalog;
  const executable = new Script(logic, { filename: 'hunt-simulation.js' });
  const version = createHash('sha256').update(logic).update(catalogCode).digest('hex');
  const bosses = Array.from(catalog.commissions.ids);
  const select = (value, allowed, title) => {
    if (!allowed.includes(value)) throw Error(title + '無效　' + String(value));
    return value;
  };
  const integer = (n, min, max, title) => {
    if (!Number.isInteger(n) || n < min || n > max) throw Error(title + '超出範圍　' + String(n));
    return n;
  };

  function optionsFor(input) {
    if (input.team !== undefined && !Array.isArray(input.team)) throw Error('編成必須為席位陣列');
    if (input.retryWaves !== undefined && !Array.isArray(input.retryWaves)) throw Error('重試波數必須為陣列');
    if (input.actions !== undefined && !Array.isArray(input.actions)) throw Error('手動指令必須為陣列');
    const crew = integer(input.team?.length ?? input.crew ?? 2, 1, 4, '人數');
    const availableStyles = Object.keys(catalog.cpuStyles);
    const defaultParty = ['chidori', 'homura', 'yukino', 'yozuki'];
    const team = Array.from({ length: crew }, (_, i) => {
      const seat = input.team?.[i] ?? {};
      return {
        hero: select(seat.hero ?? defaultParty[i], catalog.heroIds, '角色'),
        weapon: select(seat.weapon ?? 'basic', Object.keys(catalog.swords), '武器'),
        passive: seat.passive == null ? null : select(seat.passive, catalog.passiveIds, '討伐被動'),
        style: select(seat.style ?? input.style ?? 'balanced', availableStyles, '作戰風格'),
        control: select(seat.control ?? 'cpu', ['cpu', 'manual'], '操作方式'),
      };
    });
    return {
      boss: select(input.boss, bosses, '首領'),
      seed: integer(input.seed, 0, 0xffffffff, '種子'),
      team,
      autoFollow: input.autoFollow !== false,
      effects: select(input.effects ?? 'simple', ['simple', 'fast', 'full'], '演出'),
      waveLimit: integer(input.waveLimit ?? 24, 1, 1000, '波數上限'),
      retryWaves: [...new Set(input.retryWaves ?? [])].map(wave => integer(wave, 1, 1000, '重試波數')),
      actions: (input.actions ?? []).map(action => {
        const seat = integer(action.seat, 0, crew - 1, '手動席位');
        if (team[seat].control !== 'manual') throw Error('手動指令須指定手動席位');
        const kind = select(action.kind, ['pair', 'active', 'ward', 'finish'], '手動指令');
        const indices = action.indices ?? [];
        if (!Array.isArray(indices) || kind === 'pair' && indices.length !== 2 ||
            kind !== 'pair' && indices.length !== 0) throw Error('配對需指定兩張牌，其他指令不指定牌位');
        return { wave: integer(action.wave, 1, 1000, '指令波數'), seat, kind,
          indices: indices.map(index => integer(index, 0, 27, '手牌索引')) };
      }),
    };
  }

  // 每場獨立亂數、時鐘、DOM、記憶體進度和正式回港領獎狀態。
  async function run(input, { trace: includeTrace = true } = {}) {
    const options = optionsFor(input);
    const clock = virtualClock();
    const wallet = { seen: false, ore: 0, core: 0, wins: 0, skips: 0, best: 0, fastest: null, flawless: null };
    const trip = catalog.startHunt(wallet);
    const log = [], waves = [], messages = [];
    let handler, report, lastChange = 0, cursor = 0, finish, error, limit;
    let expectedOre = 0, expectedWins = 0, rewardErrors = 0;
    const retries = new Set();
    const hook = {
      autoLead: options.team[0].control === 'cpu', headless: true,
      attach: api => { handler = api; },
      act(wave, seat, kind, indices = []) {
        log.push({ at: clock.time, wave, seat, kind, indices });
        lastChange = clock.time;
      },
      capture(event, snapshot) {
        waves.push({ event, at: clock.time, ...snapshot });
        if (event === 'settled') report = snapshot;
        lastChange = clock.time;
      },
    };
    const receiver = message => {
      if (message.event === 'control') return;
      catalog.recordHunt(wallet, trip, message);
      expectedOre = Math.max(expectedOre, message.won ? 3 : message.paid);
      expectedWins ||= Number(message.won);
      if (wallet.ore !== expectedOre || wallet.core !== expectedWins || wallet.wins !== expectedWins) rewardErrors++;
      messages.push(message);
      if (message.event === 'finish') finish = message;
    };
    const globals = simulationGlobals(options, simulationRandom(options.seed), clock, receiver, hook);
    const fail = reason => { error = reason?.message ?? String(reason); };
    process.on('unhandledRejection', fail);
    try {
      executable.runInContext(createContext(globals), { timeout: 10_000 });
      while (!error && !finish && !limit) {
        await setImmediate();
        if (error) break;
        if (report) {
          const settled = report;
          report = null;
          if (settled.settled) handler.advance();
          else if (options.retryWaves.includes(settled.wave) && !retries.has(settled.wave)) {
            retries.add(settled.wave);
            hook.act(settled.wave, null, 'retry');
            handler.retry();
          } else if (settled.rows.some(row => row.health === 0)) handler.advance();
          else if (settled.wave >= options.waveLimit) limit = '到達波數上限';
          else handler.advance();
          continue;
        }
        const next = options.actions[cursor];
        if (next && next.wave === handler.state().wave && handler.command(next.seat, next.kind, next.indices)) {
          cursor++;
          continue;
        }
        if (!clock.step()) {
          error = '沒有可執行的操作或排程';
          break;
        }
        if (clock.time - lastChange > 10_000) error = '10 秒虛擬時間未出招或結算';
      }
    } catch (failure) {
      fail(failure);
    } finally {
      process.off('unhandledRejection', fail);
    }
    const status = finish ? (finish.won ? 'win' : 'loss') : limit ? 'limit' : 'stuck';
    const result = {
      options, status, wave: finish?.wave ?? waves.at(-1)?.wave ?? 0,
      reward: { ore: wallet.ore, core: wallet.core, errors: rewardErrors },
      ...(status === 'stuck' || status === 'limit' ? { reason: error ?? limit, last: log.at(-1) ?? null } : {}),
    };
    return includeTrace || status === 'stuck' || status === 'limit' || rewardErrors
      ? { ...result, trace: log, waves, messages, final: (() => { try { return handler?.state(); } catch { return null; } })() }
      : result;
  }

  return { version, revision, bosses, run, optionsFor };
}

export function median(numbers) {
  const ordered = [...numbers].sort((a, b) => a - b), i = Math.floor(ordered.length / 2);
  if (!ordered.length) return null;
  return ordered.length % 2 ? ordered[i] : (ordered[i - 1] + ordered[i]) / 2;
}

export function summarize(results) {
  const groups = new Map();
  for (const result of results) {
    const { boss, team } = result.options;
    const key = team.length + ':' + boss;
    const group = groups.get(key) ?? { boss, crew: team.length, games: 0, wins: [], losses: 0, stuck: 0, limits: 0, rewardErrors: 0 };
    groups.set(key, group);
    group.games++;
    group.rewardErrors += result.reward.errors;
    if (result.status === 'win') group.wins.push(result.wave);
    else if (result.status === 'loss') group.losses++;
    else if (result.status === 'stuck') group.stuck++;
    else group.limits++;
  }
  return Array.from(groups.values(), ({ wins, ...group }) => ({
    ...group, wins: wins.length, winRate: wins.length / group.games,
    medianWinningWave: median(wins), zeroWins: !wins.length,
  }));
}
