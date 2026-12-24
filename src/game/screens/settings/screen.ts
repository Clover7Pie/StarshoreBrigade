import type { ScreenDef } from '../../shell/types';
import { settingsView } from './view';

export default {
  id: 'settings', name: '設定', kind: 'panel',
  open: context => settingsView(context),
} satisfies ScreenDef;
