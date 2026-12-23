import { createContext, Script } from 'node:vm';

// 新戰鬥核心的執行環境。不給任何假畫面；會讓結果不固定的東西一碰就報錯，所以每一局比對都順便驗證核心沒有取用。
export const forbidden = ['document', 'window', 'parent', 'navigator', 'location', 'localStorage', 'sessionStorage', 'indexedDB',
  'performance', 'crypto', 'Date', 'fetch', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate',
  'requestAnimationFrame', 'cancelAnimationFrame', 'queueMicrotask', 'matchMedia', 'ResizeObserver', 'Image', 'Audio', 'AudioContext'];

export function loadCore(logic) {
  const refuse = name => () => { throw Error('戰鬥核心不能取用 ' + name); };
  const globals = {
    structuredClone,
    Math: Object.defineProperty(Object.create(Math), 'random', { get: refuse('Math.random') }),
  };
  for (const name of forbidden) Object.defineProperty(globals, name, { get: refuse(name) });
  const context = createContext(globals);
  new Script(logic, { filename: 'hunt-core.js' }).runInContext(context, { timeout: 10_000 });
  return new Script('HuntCore').runInContext(context);
}

export const coreSetup = ({ boss, seed, autoFollow, team }) => ({
  boss, seed, autoFollow,
  // 舊版不看手動的 1P 選了什麼作戰風格，一律記為均衡。
  seats: team.map(({ hero, weapon, passive, style, control }, i) =>
    ({ hero, weapon, passive, style: i || control === 'cpu' ? style : 'balanced', cpu: control === 'cpu' })),
});

// 每次推進多少規則時間，模擬畫面更新的快慢。完整演出逐件推進，才能和基準的時間逐毫秒比對。
const frames = { fast: 1000 / 30, simple: 250 };

// 讓新核心回答模擬器的問題，介面和舊版戰鬥頁那一組相同。
export function coreSession(core, options, { hook, receiver, log }) {
  const frame = frames[options.effects];
  let battle, { autoFollow } = options;
  const session = {
    get time() { return battle?.time ?? 0; },
    step() {
      if (battle.nextIn === null) return false;
      deliver(battle.advance(frame));
      return true;
    },
    handler: {
      state: () => battle.state(),
      retry: () => deliver(battle.command({ kind: 'retry' }).show),
      advance() {
        const { accepted, show } = battle.command({ kind: 'next' });
        if (accepted) deliver(show);
        else report(battle.report('finish'));
      },
    },
    perform({ seat, kind, indices = [] }) {
      const before = battle.state(), count = log.length;
      // 舊版模擬器只在沒有人出招時下這幾種指令，腳本依此等候，比對時機才會一致。
      if (!options.overlap && ['pair', 'active', 'ward', 'finish'].includes(kind) && before.busySeats.length) return false;
      const { accepted, show } = battle.command(kind === 'auto-follow' ? { kind, on: autoFollow = !autoFollow } : { kind, seat, indices });
      deliver(show);
      // 換手和無牌可配的收招不算出招，由這裡補記。
      if (accepted && log.length === count) hook.act(before.wave, seat, kind, [], before);
      return accepted;
    },
  };
  const report = message => receiver({ id: 'simulation', sound: false, ...message });
  function deliver(show) {
    for (const entry of show) {
      if (entry.type === 'wave') hook.capture(entry.retry ? 'retry' : 'ready', battle.state());
      else if (entry.type === 'control') report({ event: 'control', boss: options.boss, manual: entry.manual });
      else if (entry.type === 'end') {
        report(entry.report);
        hook.capture('settled', battle.state());
      }
    }
  }
  hook.attach(session.handler);
  battle = core.createBattle(coreSetup(options), {
    act: ({ wave, seat, kind, indices }) => hook.act(wave, seat, kind, indices),
  });
  deliver(battle.opening);
  return session;
}
