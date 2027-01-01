import { openCampaign } from '../../campaign/store';
import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';
import { fieldAtDoor } from './place';

// 只放登記；圖鑑館本體進場才下載。
export default {
  id: 'codex', name: '圖鑑館', kind: 'scene',
  // 首領站在自己的戰場上，進場那一刻才知道翻到哪一隻。進來之後換首領，由圖鑑館自己換場景。
  get view() { return { set: fieldAtDoor(openCampaign().save), shot: 'battle' }; },
  async open(context) {
    const { openCodex } = await import('./view').catch(cause => { throw new CodeMissing('圖鑑館程式沒載到', { cause }); });
    return openCodex(context);
  },
} satisfies ScreenDef;
