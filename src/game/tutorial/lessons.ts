// 教學的每一則：誰說、說什麼、指哪裡。改台詞只改這裡，tests/unit/tutorial-lessons.test.ts 會檢查字數和口吻。

/** 基本四課照順序教，後面四課第一次遇到才教。 */
export const basics = ['pick', 'count', 'chain', 'guard'] as const;
export const extras = ['charge', 'ward', 'aid', 'evolve'] as const;
export const lessons = [...basics, ...extras] as const;
export type Lesson = typeof lessons[number];

/**
 * 手指怎麼動。tap 點一下；double 同一個地方點兩下；pair 先點第一個、再點第二個；
 * point 只指著、不點；none 沒有手指，只框出位置，用在連消正在演的時候。
 */
export type Gesture = 'tap' | 'double' | 'pair' | 'point' | 'none';
export type Mood = 'normal' | 'happy' | 'angry' | 'surprised';

export interface Line {
  readonly who: 'chidori' | 'homura';
  readonly mood: Mood;
  readonly say: string;
  /** 沒選上的備選，換口味時直接對調。 */
  readonly spare: string;
  readonly gesture: Gesture;
  /** 說話時規則時間停住，慢慢看也不會吃虧。連消演到一半不能停。 */
  readonly hold: boolean;
  /** 周圍稍微變暗。 */
  readonly dim: boolean;
}

/** 一課通常一句，援護依情況分開說：焰華求援、別人求援、自己要人幫忙、選要斬的牌。 */
export type Beat = Lesson | 'aid-other' | 'aid-me' | 'aid-cut';

export const lines: Readonly<Record<Beat, Line>> = {
  pick: { who: 'homura', mood: 'happy', say: '點這兩張一樣的！', spare: '一樣的兩張，點下去！', gesture: 'pair', hold: true, dim: true },
  count: { who: 'homura', mood: 'normal', say: '數字大的，砍下去！', spare: '數字越大，打越痛！', gesture: 'tap', hold: true, dim: true },
  chain: { who: 'chidori', mood: 'surprised', say: '靠在一起又消了！', spare: '還在消！停不下來！', gesture: 'none', hold: false, dim: false },
  guard: { who: 'homura', mood: 'normal', say: '消到全進框，就不痛！', spare: '框外的牌會打到妳！', gesture: 'point', hold: true, dim: true },
  charge: { who: 'chidori', mood: 'happy', say: '滿了滿了！快按！', spare: '閃電滿了，讓我斬！', gesture: 'tap', hold: true, dim: true },
  ward: { who: 'homura', mood: 'normal', say: '用護符，這下擋得住！', spare: '護符拿出來，擋住！', gesture: 'tap', hold: true, dim: true },
  aid: { who: 'homura', mood: 'surprised', say: '快點我！幫我斬一張！', spare: '擋不住啦，快來幫我！', gesture: 'tap', hold: true, dim: true },
  'aid-other': { who: 'chidori', mood: 'surprised', say: '她撐不住了，快點她！', spare: '快點她，幫忙斬一張！', gesture: 'tap', hold: true, dim: true },
  'aid-me': { who: 'homura', mood: 'happy', say: '點這裡，叫人幫妳斬！', spare: '點這裡，我幫妳斬！', gesture: 'tap', hold: true, dim: true },
  'aid-cut': { who: 'homura', mood: 'happy', say: '這張點兩下，斬！', spare: '挑一張，點兩下！', gesture: 'double', hold: true, dim: true },
  evolve: { who: 'homura', mood: 'surprised', say: '牠換招了，看這裡！', spare: '牠變強了，小心！', gesture: 'point', hold: true, dim: true },
};
