import type { Script } from '../../types';

// 接在玄龜戰後她第一次現身之後。她認得碎片：嘴上不承認，但叫人別用手摸。原因到第二章結束才說。
export default {
  id: 'yozuki', title: '夜月加入', event: 'join:yozuki',
  place: { set: 'harbor', shot: 'port', toward: [1.2, 4.6, -20], by: .05, seconds: 40 },
  sides: { chidori: 'left', homura: 'left', yukino: 'left', yozuki: 'right' },
  recap: '夜月加入了。她話很少，好像認得那塊碎片，卻不肯說。',
  lines: [
    { who: 'yozuki', face: 'normal', text: '夜月。……介紹完了。' },
    { who: 'chidori', face: 'surprised', text: '就這樣？妳好歹多說兩句啊！' },
    { who: 'yozuki', face: 'closed', react: { chidori: 'angry' }, text: '不必。妳一個人說了兩人份。' },
    { who: 'homura', face: 'happy', react: { yozuki: 'normal' }, text: '哈哈哈！小閃電，被說中啦！' },
    { who: 'yukino', face: 'normal', react: { yozuki: 'surprised' }, text: '報告。那塊碎片，閣下看了三次。' },
    { who: 'yozuki', face: 'angry', text: '……數這個做什麼。' },
    { who: 'chidori', face: 'surprised', react: { yozuki: 'closed' }, text: '咦，夜月妳認得那塊鐵片？' },
    { who: 'yozuki', face: 'normal', text: '不認得。……別直接用手摸就是了。' },
    { who: 'chidori', face: 'angry', loud: true, text: '那不就是認得嗎！' },
    { who: 'yozuki', face: 'closed', text: '風大，聽不見。受傷也別管我，我會自己討回來。' },
  ],
} satisfies Script;
