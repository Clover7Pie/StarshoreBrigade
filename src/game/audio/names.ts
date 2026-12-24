// 聲音的名稱。音樂放在 `src/assets/audio/music-<名稱>/`，音效檔放在 `src/assets/audio/sfx-<名稱>/`。
export const musicNames = ['title', 'port', 'battle', 'battle-phase4', 'victory'] as const;
export type MusicName = typeof musicNames[number];

/** 遊戲裡叫得出名字的音效。 */
export const soundNames = ['select', 'match', 'slash', 'guard', 'hurt', 'skill', 'ward', 'aid', 'phase', 'forge', 'button'] as const;
export type SoundName = typeof soundNames[number];

/** 只拿來疊在別的音效上的檔案。 */
export const layerNames = ['sparkle', 'bell'] as const;
export type FileName = SoundName | typeof layerNames[number];

export const fileKeys: readonly string[] = [...musicNames.map(name => 'music-' + name), ...([...soundNames, ...layerNames].map(name => 'sfx-' + name))];
