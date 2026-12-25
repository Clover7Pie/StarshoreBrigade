// 戰鬥畫面接教學的地方：進場時叫一次，每格 step，離開時 dispose。
import type { ScreenContext } from '../shell/types';
import { Coach, type Field } from './coach';
import { lessonMemory } from './setup';

/**
 * 沒教過的才教，教過就記進 `campaign` 的 hints。全新玩家從選牌教起；打贏過的只補沒遇過的。
 * 重看教學用的是記憶體裡的空存檔，所以從頭教一遍，也不會動到玩家的進度。
 */
export function startCoach(field: Field, campaign: Parameters<typeof lessonMemory>[0], { device }: Pick<ScreenContext, 'device'>) {
  // 打贏第一戰，之後開遊戲就直接到港口。
  field.session.on(cue => {
    if (cue.kind === 'end' && !field.session.shown.boss && campaign.save.scene !== 'port') campaign.update(save => ({ save: { ...save, scene: 'port' } }));
  });
  return new Coach(field, lessonMemory(campaign), { calm: () => device.calm, textures: device.textures });
}
