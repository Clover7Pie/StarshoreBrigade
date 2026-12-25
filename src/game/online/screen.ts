import type { ScreenDef } from '../shell/types';
import { html } from '../ui/dom';

/** 連線共鬥兩場之間的空場景：人在房間時看不到它；開戰和重連時，戰鬥載好之前先看到海灘和一句話。 */
export default {
  id: 'online', name: '連線共鬥', kind: 'scene',
  view: { set: 'reef', shot: 'battle' },
  open: () => ({ el: html('<div class="between"><p class="note" role="status">正在接上戰場…</p></div>') }),
} satisfies ScreenDef;
