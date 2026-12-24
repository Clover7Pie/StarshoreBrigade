import type { Script } from '../../types';

export default {
  id: 'prologue', title: '序章', event: 'prologue',
  place: { set: 'harbor', shot: 'port', toward: [1.2, 4.6, -20], by: .05, seconds: 40 },
  sides: { chidori: 'left', homura: 'right' },
  recap: '守護海岸的巨蟹核心失控，封住了航道。千鳥和焰華組成星岸破魔團，要去叫醒牠。',
  lines: [
    { picture: 'town', text: '星岸港有位老鄰居，潮甲巨蟹。浪再大，牠往外海一趴就沒事。' },
    { text: '漁船靠牠擋風，海鷗在牠背上睡午覺。牠從來沒生過氣。' },
    { picture: 'rampage', text: '直到那天，牠的核心亮起刺眼的藍光。' },
    { text: '守了一輩子海岸的巨蟹，回頭封住了航道。' },
    { picture: null, who: 'chidori', face: 'angry', loud: true, text: '三天了！三天沒船！我包裡的信都快發霉了！' },
    { who: 'homura', face: 'happy', react: { chidori: 'surprised' }, text: '發霉的是妳上禮拜的飯糰吧，哈哈哈！' },
    { who: 'chidori', face: 'angry', text: '……飯糰先不管！我現在就去把牠打醒！' },
    { who: 'homura', face: 'surprised', text: '慢著慢著！我上週給妳的劍呢？' },
    { who: 'chidori', face: 'sad', text: '……斷了。就、就跑太快，撞到門。' },
    { who: 'homura', face: 'happy', loud: true, text: '哈哈哈！行，再給妳打一把，包在我身上！' },
    { who: 'homura', face: 'normal', react: { chidori: 'normal' }, text: '聽好啊，牠不是變壞，是核心出了毛病。打到核心停下來，牠就醒了。' },
    { who: 'chidori', face: 'happy', text: '不是打倒，是叫牠起床？那我最會了！' },
    { who: 'homura', face: 'surprised', text: '就我們兩個？好歹取個團名吧！' },
    { picture: 'team', who: 'chidori', face: 'happy', loud: true, text: '星岸破魔團！剛想的，好了快走！' },
    { who: 'homura', face: 'happy', text: '哈哈哈！小閃電，妳劍還沒拿啊！' },
  ],
} satisfies Script;
