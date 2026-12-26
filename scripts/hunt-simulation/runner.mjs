import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createContext, Script } from 'node:vm';
import { coreSession, loadCore } from './core-host.mjs';
import { seatControls, simulationGlobals, virtualClock } from './host.mjs';
import { simulationRandom } from './random.mjs';

// 以這支程式所在的專案為準。凍結版保有同樣的目錄結構，因此只會讀到凍結的戰鬥程式。
const root = new URL('../../', import.meta.url);
// core 是不碰畫面的新戰鬥核心，預設用它。battle 是舊版戰鬥頁，只剩錄對照局（record-overlap.mjs）會指定。兩者回報同樣的事件。
const engines = {
  battle: { entry: 'src/hunt/battle.js', name: 'HuntLogic' },
  core: { entry: 'src/game/core/index.ts', name: 'HuntCore' },
};
const indexCount = { pair: 2, aid: 1 };
// settle 是沒有可配的牌時收招，takeover 與 delegate 是把電腦席位換成手動、把手動席位交給電腦。
// aim 是準備援護斬但還沒選牌（再下一次取消），keep-aid 是保留援護，auto-follow 是切換自動追擊。
const commandKinds = ['pair', 'active', 'ward', 'aid', 'continue', 'finish', 'settle', 'takeover', 'delegate',
  'aim', 'keep-aid', 'auto-follow'];
// 電腦席位也可以由玩家代為求援，後兩種不屬於任何席位。
const openToAll = ['aid', 'aim', 'keep-aid', 'auto-follow'];
// 指令可以指定時機，並用 at 限定最早在第幾毫秒執行。idle 是沒有人在出招，busy 是有人正在出招，end 是這一波已經結算。
const momentOf = ({ phase, busySeats }) => phase === 'end' ? 'end' : phase !== 'play' ? null :
  busySeats.length ? 'busy' : 'idle';

async function compile(entry, name) {
  const { build } = await import('vite');
  const result = await build({
    configFile: false, mode: 'hunt-simulation', logLevel: 'error',
    build: { write: false, lib: { entry: fileURLToPath(new URL(entry, root)), formats: ['iife'], name } },
  });
  const bundle = result[0].output.find(chunk => chunk.type === 'chunk' && chunk.isEntry);
  if (!bundle) throw Error('模擬腳本未產生');
  return bundle.code;
}

export async function buildSimulation(engine = 'core') {
  const [logic, catalogCode] = await Promise.all([
    compile(engines[engine].entry, engines[engine].name),
    compile('tests/simulation/catalog.ts', 'HuntCatalog'),
  ]);
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  return { engine, logic, catalogCode, revision };
}

// 舊版戰鬥頁：假畫面節點、虛擬時鐘和固定亂數。
const legacySessions = executable => (options, { hook, receiver, log }) => {
  const clock = virtualClock();
  let handler;
  const attached = { ...hook, attach(api) { handler = api; hook.attach(api); } };
  const globals = simulationGlobals(options, simulationRandom(options.seed), clock, receiver, attached);
  let aiming = null;
  function perform({ seat, kind, indices = [] }) {
    const plays = ['pair', 'active', 'ward', 'finish'].includes(kind);
    if (plays && !options.overlap) return handler.command(seat, kind, indices);
    const before = handler.state(), count = log.length, controls = seatControls(globals.document, seat);
    const acted = () => log.length > count;
    if (plays) { controls[kind](...indices); return acted(); }
    // 換波或收招後，準備中的援護斬會自動取消。
    if (aiming && (before.wave !== aiming.wave || before.phase !== 'play' || before.rows[aiming.seat].state !== 'offer')) aiming = null;
    if (kind === 'aid') {
      const done = controls.aid(indices[0], acted, aiming?.seat === seat);
      if (done) aiming = null;
      return done;
    }
    if (kind === 'keep-aid') { globals.document.getElementById('keepAid').onclick(); return acted(); }
    if (kind === 'auto-follow') {
      const box = globals.document.getElementById('autoFollow');
      box.checked = !box.checked;
    } else if (kind === 'aim') {
      if (!controls.aim()) return false;
      aiming = aiming ? null : { seat, wave: before.wave };
    } else if (kind === 'continue') {
      if (!controls.continuePairing()) return false;
    } else if (kind === 'settle') {
      controls.settle();
      if (handler.state().rows[seat].state === before.rows[seat].state) return false;
    } else {
      const manual = kind === 'takeover';
      if (before.manualSeats.includes(seat) === manual) return false;
      controls.swapDriver();
      if (handler.state().manualSeats.includes(seat) !== manual) return false;
    }
    // 戰鬥程式只在出招時回報，這幾種由這裡補記。
    if (log.length === count) hook.act(before.wave, seat, kind, [], before);
    return true;
  }
  executable.runInContext(createContext(globals), { timeout: 10_000 });
  return { get time() { return clock.time; }, get due() { return clock.due; }, step: clock.step, perform };
};

export async function createSimulator(compiled) {
  const { engine = 'core', logic, catalogCode, revision } = compiled ?? await buildSimulation();
  const context = createContext();
  new Script(catalogCode, { filename: 'hunt-catalog.js' }).runInContext(context);
  const catalog = context.HuntCatalog;
  const core = engine === 'core' && loadCore(logic);
  const openSession = core ? (options, tools) => coreSession(core, options, tools) :
    legacySessions(new Script(logic, { filename: 'hunt-simulation.js' }));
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
    const manual = team.map(seat => seat.control === 'manual');
    return {
      boss: select(input.boss, bosses, '首領'),
      seed: integer(input.seed, 0, 0xffffffff, '種子'),
      team,
      autoFollow: input.autoFollow !== false,
      effects: select(input.effects ?? 'simple', ['simple', 'fast', 'full'], '演出'),
      waveLimit: integer(input.waveLimit ?? 24, 1, 1000, '波數上限'),
      // 照玩家的實際操作，隊友正在出招時也能下指令。基準錄製時一律等到沒有人出招。
      ...(input.overlap ? { overlap: true } : {}),
      retryWaves: [...new Set(input.retryWaves ?? [])].map(wave => integer(wave, 1, 1000, '重試波數')),
      actions: (input.actions ?? []).map(action => {
        const seat = integer(action.seat, 0, crew - 1, '手動席位');
        const kind = select(action.kind, commandKinds, '手動指令');
        // 試錯可以指定任何席位。換手之後，後面的指令依換手後的操作者檢查。
        if (!action.probe && !openToAll.includes(kind)) {
          if (kind === 'takeover' ? manual[seat] : !manual[seat]) throw Error('手動指令須指定手動席位');
          if (['takeover', 'delegate'].includes(kind)) {
            if (!seat) throw Error('1P 不能換手');
            manual[seat] = kind === 'takeover';
          }
        }
        const indices = action.indices ?? [];
        if (!Array.isArray(indices) || indices.length !== (indexCount[kind] ?? 0)) {
          throw Error('配對需指定兩張牌，援護斬需指定一張牌，其他指令不指定牌位');
        }
        return { wave: integer(action.wave, 1, 1000, '指令波數'), seat, kind,
          indices: indices.map(index => integer(index, 0, 27, '手牌索引')),
          ...(action.when ? { when: select(action.when, ['idle', 'busy', 'end'], '指令時機') } : {}),
          ...(action.at === undefined ? {} : { at: integer(action.at, 0, 1e9, '指令時間') }),
          ...(action.probe ? { probe: true } : {}) };
      }),
    };
  }

  // 每場獨立亂數、時鐘、DOM、記憶體進度和正式回港領獎狀態。
  // actions 依序執行，每道等到成立才輪下一道。標上 probe 的是試錯，只試一次，並記錄接受或拒絕。
  // events 另外依發生順序收集每道指令執行前的戰況、每波戰況和回港訊息。
  // pilot 看戰況替手動席位提出候選指令，只用來編寫指令；重跑時一律使用寫定的 actions。
  async function run(input, { trace: includeTrace = true, events: includeEvents = false, pilot } = {}) {
    const options = optionsFor(input);
    const wallet = { seen: false, ore: 0, core: 0, wins: 0, skips: 0, best: 0, fastest: null, flawless: null };
    const trip = catalog.startHunt(wallet);
    const log = [], waves = [], messages = [], events = [], commands = [];
    const note = (type, detail) => { if (includeEvents) events.push({ type, at: session.time, ...detail }); };
    let session = { time: 0 }, handler, report, lastChange = 0, cursor = 0, finish, error, limit;
    let commanded = false;
    let expectedOre = 0, expectedWins = 0, rewardErrors = 0;
    const retries = new Set();
    const hook = {
      autoLead: options.team[0].control === 'cpu', headless: true,
      attach: api => { handler = api; },
      act(wave, seat, kind, indices = [], before = includeEvents ? handler.state() : null) {
        log.push({ at: session.time, wave, seat, kind, indices });
        // 一道指令可能連帶收招，只有第一個動作是指令本身。
        note('act', { wave, seat, kind, indices, before, commanded });
        commanded = false;
        lastChange = session.time;
      },
      capture(event, snapshot) {
        waves.push({ event, at: session.time, ...snapshot });
        note(event, { wave: snapshot.wave, state: snapshot });
        if (event === 'settled') report = snapshot;
        lastChange = session.time;
      },
    };
    const receiver = message => {
      if (message.event === 'control') return note('control', { wave: handler.state().wave, manual: message.manual });
      catalog.recordHunt(wallet, trip, message);
      expectedOre = Math.max(expectedOre, message.won ? 3 : message.paid);
      expectedWins ||= Number(message.won);
      if (wallet.ore !== expectedOre || wallet.core !== expectedWins || wallet.wins !== expectedWins) rewardErrors++;
      messages.push(message);
      note('message', { wave: message.wave, message });
      if (message.event === 'finish') finish = message;
    };
    function command(action) {
      commanded = true;
      try { return session.perform(action); } finally { commanded = false; }
    }
    function attempt(action) {
      const before = handler.state(), accepted = command(action), after = handler.state();
      note('probe', { wave: before.wave, seat: action.seat, kind: action.kind, indices: action.indices, accepted, before, after });
      return true;
    }
    function due({ wave, when, at = 0 }) {
      if (session.time < at) return false;
      const state = handler.state();
      return (wave === undefined || wave === state.wave) && (!when || when === momentOf(state));
    }
    const fail = reason => { error = reason?.message ?? String(reason); };
    process.on('unhandledRejection', fail);
    try {
      session = openSession(options, { hook, receiver, log });
      while (!error && !finish && !limit) {
        // 舊版戰鬥頁用非同步函式排演出，要等它們跑完。
        if (engine === 'battle') await setImmediate();
        if (error) break;
        const next = options.actions[cursor];
        // 玩家的指令排在同一刻的排程之後。舊戰鬥頁多了只管畫面的排程，不等完會插進不同的位置。
        const candidates = options.overlap && session.due ? [] : next ? [next] : pilot?.(handler.state(), retries) ?? [];
        const chosen = candidates.find(item => due(item) && (item.probe ? attempt(item) : !report && command(item)));
        if (chosen) {
          if (next) cursor++;
          else commands.push({ ...chosen, wave: handler.state().wave, ...(chosen.when ? { at: session.time } : {}) });
          continue;
        }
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
        if (!session.step()) {
          error = '沒有可執行的操作或排程';
          break;
        }
        if (session.time - lastChange > 10_000) error = '10 秒虛擬時間未出招或結算';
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
      ...(includeEvents ? { events } : {}),
      ...(pilot ? { commands } : {}),
      ...(status === 'stuck' || status === 'limit' ? { reason: error ?? limit, last: log.at(-1) ?? null } : {}),
    };
    return includeTrace || status === 'stuck' || status === 'limit' || rewardErrors
      ? { ...result, trace: log, waves, messages, final: (() => { try { return handler?.state(); } catch { return null; } })() }
      : result;
  }

  return { version, revision, bosses, catalog, run, optionsFor };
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
