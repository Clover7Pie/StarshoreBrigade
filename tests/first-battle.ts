import type { Upgrade } from '../src/data/balance';
import type { LocalBattle } from '../src/session/local';
import { act, choose } from './unit/play';

// 僅指定操作。數字是選牌時的手牌格（從 1 開始），保留點選順序。
type Input = number[] | '等待' | '凝氣' | '重抽' | Upgrade;
export const seed = 1;
const opening: Input[] = [[1],'凝氣',[1,2],[1,2,3],[1],[1,2],[1,2,3],'重抽','守護',[4]];
export const routes: Record<'victory'|'defeat', Input[]> = {
  victory:[...opening,[1,2],[1,2,3],'守護',[2],[1,2],[1,2,3],[1],[1,2],'凝氣',
    [1,2,3],'爆發',[3],[1,2],[1,2,3],[1],[1,2],[1,2,3]],
  defeat:[...opening,'等待',[1,2],[1,2,3],[1],[1,2],'守護',[5,1,2],'等待',[1],'等待',
    [1,2],'等待','凝氣','等待',[1,2,3],'爆發',[6],'等待'],
};

export function playStep(game: LocalBattle, input: Input) {
  if (Array.isArray(input)) return act(game,'cast',...input.map(n => n-1));
  if (input === '等待') return act(game,'wait');
  if (input === '凝氣') return act(game,'charge');
  return choose(game,input === '重抽' ? undefined : input);
}
