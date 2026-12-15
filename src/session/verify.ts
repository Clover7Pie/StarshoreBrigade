import { rulesVersion, type Opening } from '../core/battle';
import { elements, type BattleData } from '../data/balance';
import type { LocalBattle } from './local';
import { format, timeline, type ReplayFile } from './replay';

type Fields = Record<string, unknown>;
function object(value: unknown): value is Fields {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function valid(value: unknown, field: string): asserts value {
  if (!value) throw Error('戰報格式錯誤，請檢查 ' + field);
}

function integer(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value < 2 ** 48;
}

function list(value: unknown, choices: readonly string[]) {
  return Array.isArray(value) && value.every(item => choices.includes(item));
}

// 只讓已檢查的開局和指令進入裁決器。檔案中的事件和快照僅用來比對。
function checkOpening(value: unknown, data: BattleData): asserts value is Opening {
  valid(object(value) && typeof value.battleId === 'string' && value.battleId && integer(value.seed), '開局');
  const common = ['hp','time','capacity'];
  for (const [key,v] of Object.entries(value)) {
    if (key === 'battleId' || key === 'seed') continue;
    if (key === 'revives') valid(integer(v),key);
    else if (key === 'ailments') valid(typeof v === 'boolean',key);
    else if (key === 'draws') valid(list(v,elements),key);
    else {
      valid((key === 'player' || key === 'dragon') && object(v),key);
      const player = key === 'player';
      const numbers = common.concat(player ? ['seat','combo','shield','rerolls'] : ['intent','phase']);
      for (const [name,item] of Object.entries(v)) {
        const path = key + '.' + name;
        if (numbers.includes(name)) valid(integer(item),path);
        else if (name === 'hand') valid(list(item,player ? [...elements,...Object.keys(data.specials)] : elements),path);
        else if (player && name === 'id') valid(typeof item === 'string',path);
        else if (player && name === 'passives') valid(list(item,Object.keys(data.passives)),path);
        else if (player && name === 'afflicted') valid(Array.isArray(item) && item.every(integer),path);
        else throw Error('不支援的開局欄位 ' + path);
      }
    }
  }
}

function describe(value: unknown) {
  if (value === undefined) return '缺少欄位';
  if (Array.isArray(value)) return `陣列（${value.length} 項）`;
  if (object(value)) return '物件';
  return JSON.stringify(value).slice(0,100);
}

// JSON 省略 undefined。逐欄比對，不依賴物件屬性排列順序。
function compare(expected: unknown, actual: unknown, step: number, path: string) {
  if (expected === actual) return;
  if (Array.isArray(expected) && Array.isArray(actual)) {
    for (let i=0; i<Math.max(expected.length,actual.length); i++) {
      compare(expected[i],actual[i],step,`${path}[${i}]`);
    }
    return;
  }
  if (object(expected) && object(actual)) {
    for (const key of new Set([...Object.keys(actual), ...Object.keys(expected)])) {
      compare(Object.hasOwn(expected,key) ? expected[key] : undefined,
        Object.hasOwn(actual,key) ? actual[key] : undefined,step,path + '.' + key);
    }
    return;
  }
  throw Error(`第 ${step} 步 ${path}，預期 ${describe(expected)}，實際 ${describe(actual)}`);
}

function parse(text: string, data: BattleData): ReplayFile {
  let file: unknown;
  try { file = JSON.parse(text); }
  catch { throw Error('無法讀取戰報，請選擇完整的 JSON 檔案'); }
  valid(object(file), '檔案');
  if (file.format !== format) throw Error(`戰報格式版本不相容，需要 ${format}，收到 ${describe(file.format)}`);
  valid(object(file.initial), '初始戰況');
  for (const [id,label,current] of [
    ['rulesVersion','規則',rulesVersion],['dataVersion','平衡資料',data.version],
  ]) {
    if (file.initial[id] !== current) {
      throw Error(`${label}版本不相容，需要 ${current}，收到 ${describe(file.initial[id])}`);
    }
  }
  checkOpening(file.opening,data);
  valid(Array.isArray(file.commands) && Array.isArray(file.events) && Array.isArray(file.timeEvents), '指令或事件');
  return file as ReplayFile;
}

export function verifyReplay(text: string, data: BattleData, create: (opening: Opening) => LocalBattle) {
  const file = parse(text,data);
  const session = create(file.opening);
  compare(file.initial,session.read(),0,'initial');
  let step = 0, timeIndex = 0;
  for (const [i,cmd] of file.commands.entries()) {
    const field = `第 ${step+1} 步 commands[${i}]`;
    valid(object(cmd) && Array.isArray(cmd.cards) && cmd.cards.every(integer),field);
    valid(cmd.version === i,field + '.version');
    const result = session.submit(cmd);
    if (!result.ok) throw Error(field + '，' + result.reason);
    for (const event of result.events) {
      compare(file.events[step],event,step+1,`events[${step}]`);
      step++;
      for (const movement of timeline([event])) {
        compare(file.timeEvents[timeIndex],movement,step,`timeEvents[${timeIndex}]`);
        timeIndex++;
      }
    }
  }
  compare(file.events.length,step,step+1,'events.length');
  compare(file.timeEvents.length,timeIndex,step+1,'timeEvents.length');
  compare(file.final,session.read(),step,'final');
  return session.replay();
}
