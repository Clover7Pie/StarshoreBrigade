// 結局之後大家過得怎樣，一人一句。片尾的相片旁邊用。要和結局、各隻首領的戰後對話對得上。
import type { Hero } from '../../hunt/heroes';
import type { BossId } from '../../hunt/roster';

export const beastsAfter: Readonly<Record<BossId, string>> = {
  crab: '又趴回外海擋浪。海鷗也搬回來了。',
  stone: '乾季到了，瀑布照樣從背上流下來。',
  forest: '角上又開了新花。樵夫說，春天到了。',
  lava: '趴回結晶堆裡打呵欠。地熱剛剛好。',
  frost: '替迷路的人帶路。九條尾巴輪流搖。',
  sand: '天天在遺跡門口曬太陽。',
  thunder: '今天沒打雷。採藥人撿到三根羽毛。',
  silk: '圍巾大受歡迎，已經排到明年。',
  dragon: '睡了整整七天。醒來時，月亮還在。',
  eclipse: '港口多了一隻大狗。夜月說，那是狼。',
};
export const heroesAfter: Readonly<Record<Hero, string>> = {
  chidori: '遲到的信，一個早上送完。撞了兩次門。',
  homura: '把拆下來的機器，打成三十支鍋鏟。',
  yukino: '說明書全背完了。電話還是沒打通。',
  yozuki: '飯糰還在吃。看來會吃很久。',
};
