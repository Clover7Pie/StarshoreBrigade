import { createPilot, mix } from './baseline-pilot.mjs';

// 基準要錄哪些局。全部用「完整演出」：電腦席位等動畫播完才想下一步，節奏不同勝負就會不同。
export const effects = 'full';
const crews = [1, 2, 3, 4];
const pick = (list, n) => list[n % list.length];

function* automatic({ bosses, catalog }) {
  const { heroIds, passiveIds } = catalog, swords = Object.keys(catalog.swords);
  for (const boss of bosses) for (const crew of crews) for (let seed = 1; seed <= 10; seed++) {
    // 角色依種子輪替，單人局也會輪到每一位。
    const team = Array.from({ length: crew }, (_, i) => ({ hero: pick(heroIds, i + seed) }));
    yield { group: 'matrix', boss, crew, seed, team };
  }
  // 11 把劍與 10 種被動的個數互質，依序往下排就會湊齊所有組合。
  let seat = 0;
  for (const seed of [101, 102]) for (const boss of bosses) for (const crew of crews) {
    const team = Array.from({ length: crew }, () => {
      const n = seat++;
      return { hero: pick(heroIds, n + Math.floor(n / 4)), weapon: pick(swords, n), passive: pick(passiveIds, n) };
    });
    yield { group: 'loadouts', boss, crew, seed, team };
  }
  const styles = Object.keys(catalog.cpuStyles);
  // 均衡風格已由 matrix 涵蓋。
  for (const [k, style] of styles.entries()) if (style !== 'balanced') for (const [b, boss] of bosses.entries()) for (const crew of crews) {
    const team = Array.from({ length: crew }, (_, i) => ({ hero: pick(heroIds, i + b + k), style }));
    yield { group: 'styles', name: style, boss, crew, seed: 201 + k, team };
  }
  for (const [b, boss] of bosses.entries()) {
    const team = heroIds.map((hero, i) => ({ hero, style: pick(styles, i + b) }));
    yield { group: 'styles', name: 'mixed', boss, crew: 4, seed: 211, team };
  }
}

const count = (result, ...kinds) => result.commands.filter(command => kinds.includes(command.kind)).length;
const settled = (result, wave) => result.waves.filter(item => item.event === 'settled' && item.wave === wave);
const fallen = snapshot => snapshot.rows.some(row => row.health === 0);

// 繼續配對之後，同一席同一波真的打出第二對。
const keptPairs = result => result.commands.filter((command, i) => command.kind === 'continue' &&
  result.commands.slice(i + 1).find(next => next.seat === command.seat && next.wave === command.wave)?.kind === 'pair').length;
// 重試後打出不同的結果，才看得出波初狀態有沒有還原。
const changedRetries = result => result.options.retryWaves.filter(wave => {
  const [before, after] = settled(result, wave);
  return after && JSON.stringify(before.rows) !== JSON.stringify(after.rows);
}).length;
const rescued = result => result.options.retryWaves.some(wave => {
  const [before, after] = settled(result, wave);
  return after && fallen(before) && !fallen(after);
});

function* manual({ bosses, catalog }) {
  const { heroIds, passiveIds } = catalog, swords = Object.keys(catalog.swords);
  let n = 0;
  const seats = (crew, seed, everyone) => Array.from({ length: crew }, (_, i) => {
    n++;
    return { hero: pick(heroIds, i + seed), weapon: pick(swords, n), passive: pick(passiveIds, n),
      control: everyone || i === seed % crew ? 'manual' : 'cpu' };
  });
  const waves = [1, 2, 3, 4, 5, 6, 7, 8];
  for (const boss of bosses) for (const crew of crews) {
    for (const [k, name] of ['solo', 'team'].entries()) {
      yield { group: 'manual', name, boss, crew, first: 301 + k * 100, team: seed => seats(crew, seed, k === 1),
        accept: result => count(result, 'active') > 0 && count(result, 'pair') > 1 };
    }
    if (crew > 1) {
      yield { group: 'aid', boss, crew, first: 501, team: seed => seats(crew, seed, seed % 2 === 0),
        accept: result => count(result, 'aid') > 0 };
    }
    yield { group: 'continue', boss, crew, first: 601, team: seed => seats(crew, seed, seed % 2 === 0),
      autoFollow: false, keepPairing: true, accept: result => keptPairs(result) > 1 };
  }
  for (const [b, boss] of bosses.entries()) {
    const crew = pick(crews, b);
    yield { group: 'retry', name: 'cpu', boss, crew, first: 701, team: seed => seats(crew, seed).map(seat => ({ ...seat, control: 'cpu' })),
      retryWaves: waves, accept: () => true };
    yield { group: 'retry', name: 'changed', boss, crew, first: 801, team: seed => seats(crew, seed, true),
      retryWaves: waves, accept: result => changedRetries(result) > 1 };
    // 有人倒下後重試，改打法讓全隊活下來。
    yield { group: 'retry', name: 'rescued', boss, crew: 2 + b % 3, first: 901, team: seed => seats(2 + b % 3, seed, true),
      retryWaves: waves, accept: rescued };
  }
}

const idOf = ({ group, name, boss, crew }, seed) => [group, name, boss, crew + 'p', seed].filter(Boolean).join('/');

// 手動席位的指令由 pilot 對著凍結版戰鬥試打，挑出真的觸發該情境、而且照寫定的指令重跑仍完全相同的局。
export async function createCases(sim) {
  const cases = [];
  for (const { group, name, boss, crew, seed, team } of automatic(sim)) {
    cases.push({ id: idOf({ group, name, boss, crew }, seed), input: { boss, seed, team, effects } });
  }
  for (const plan of manual(sim)) {
    let found;
    for (let seed = plan.first; !found && seed < plan.first + 100; seed++) {
      const { boss, autoFollow = true, retryWaves = [], keepPairing } = plan;
      const input = { boss, seed, team: plan.team(seed), autoFollow, retryWaves, effects };
      const pilot = createPilot({ ...input, seed: mix(seed, plan.group), cascade: sim.catalog.cascade, keepPairing });
      const drafted = await sim.run(input, { events: true, pilot });
      if (drafted.status === 'stuck' || !plan.accept(drafted)) continue;
      const scripted = { ...input, actions: drafted.commands };
      const replay = await sim.run(scripted, { events: true });
      if (JSON.stringify(replay.events) === JSON.stringify(drafted.events)) found = { id: idOf(plan, seed), input: scripted };
    }
    if (!found) throw Error('找不到能觸發的局　' + idOf(plan, plan.first));
    cases.push(found);
  }
  return cases;
}
