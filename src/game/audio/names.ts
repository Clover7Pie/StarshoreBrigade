// 聲音的名稱。音樂放在 `src/assets/audio/music-<名稱>/`，音效檔放在 `src/assets/audio/sfx-<名稱>/`。
export const musicNames = ['title', 'port', 'battle', 'battle-phase4', 'victory',
  'battle-ch2', 'battle-ch3', 'battle-dragon', 'battle-eclipse', 'story-calm', 'story-somber', 'summon', 'ending'] as const;
/** 第四階：同一首的另一種放法，不另外佔下載量（見 library.ts）。 */
export const variantNames = ['battle-dragon-phase4', 'battle-eclipse-phase4'] as const;
export type MusicName = typeof musicNames[number] | typeof variantNames[number];

/** 遊戲裡叫得出名字的音效。 */
export const soundNames = ['select', 'match', 'slash', 'guard', 'hurt', 'skill', 'ward', 'aid', 'phase', 'forge', 'button',
  // 首領
  'roar', 'beast', 'howl', 'growl', 'screech', 'chitter', 'stomp', 'splash', 'rock', 'wood', 'fire', 'blast', 'freeze', 'blizzard',
  'shatter', 'sand', 'thunder', 'silk', 'wind', 'gong',
  // 演出
  'ice-shield', 'ice-counter', 'summon-omen', 'summon-burst', 'summon-appear', 'map-light', 'page'] as const;
export type SoundName = typeof soundNames[number];

/** 只拿來疊在別的音效上的檔案。 */
export const layerNames = ['sparkle', 'bell'] as const;
export type FileName = SoundName | typeof layerNames[number];

export const fileKeys: readonly string[] = [...musicNames.map(name => 'music-' + name), ...([...soundNames, ...layerNames].map(name => 'sfx-' + name))];
