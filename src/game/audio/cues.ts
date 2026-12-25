// 戰鬥演出清單的一件事該發什麼聲音。純函式，只引用型別。
import type { Cue } from '../battle/session';
import type { BossId } from '../../hunt/roster';
import { road } from '../campaign/road';
import type { MusicName, SoundName } from './names';

export interface CueSound {
  readonly name: SoundName;
  readonly chain?: number;
  /** 相對音量。隊友的動作小聲一點。 */
  readonly level?: number;
}

/** `seat` 是玩家自己的席位。 */
export function cueSounds(cue: Cue, seat = 0): CueSound[] {
  const sound = (name: SoundName, by?: number, chain?: number): CueSound[] =>
    [{ name, ...chain === undefined ? {} : { chain }, ...by === undefined || by === seat ? {} : { level: .5 } }];
  if (cue.kind === 'act') {
    const { act, by } = cue.entry;
    return act === 'active' ? sound('skill', by) : act === 'ward' ? sound('ward', by) : act === 'aid' ? sound('aid', by) : [];
  }
  if (cue.kind === 'windup') return sound('slash', cue.entry.by);
  if (cue.kind !== 'step') return [];
  const { step, entry } = cue, by = entry.type === 'move' ? entry.by : undefined;
  switch (step.kind) {
    case 'hit': return sound('match', by, step.depth);
    case 'flames': case 'pursuit': return sound('slash', by);
    case 'team-hit': return sound('slash');
    case 'counter': return sound('ice-counter');
    case 'shield': return sound('ice-shield', by);
    case 'roar': return step.points > 0 ? sound('hurt') : [];
    case 'loss': return sound((step.losses[seat] ?? 0) + (step.extra[seat] ?? 0) > 0 ? 'hurt' : 'guard');
    case 'evolve': return sound('phase');
    default: return [];
  }
}

/**
 * 首領在第幾階（從 0 起算）該放哪一首戰鬥音樂。不給首領就照第一章。
 * 第四階：白龍和魔狼放自己主題的加快版，其他都換成第四階戰鬥曲。
 */
export function battleMusic(form: number, boss?: BossId): MusicName {
  const last = form >= 3;
  if (boss === 'dragon' || boss === 'eclipse') return last ? `battle-${boss}-phase4` : `battle-${boss}`;
  if (last) return 'battle-phase4';
  const chapter = boss ? road[boss].chapter : 1;
  return chapter === 1 ? 'battle' : `battle-ch${chapter}`;
}
