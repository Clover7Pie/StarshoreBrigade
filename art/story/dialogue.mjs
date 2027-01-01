// 把全部對話依遊戲順序匯出成一份好讀的文字檔，給人從頭讀一遍用。內容直接取自劇本，不要手改輸出檔。
// 用法（專案根目錄）：node art/story/dialogue.mjs <輸出檔.md>
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const [out] = process.argv.slice(2);
if (!out) throw Error('要寫輸出檔');
const server = await createServer({ configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const load = path => server.ssrLoadModule('/src/' + path), moods = { normal: '平常', happy: '開心', angry: '生氣', sad: '難過', surprised: '驚訝', closed: '閉眼' };
try {
  const [{ heroes }, { bosses }, { road, roadOrder }, { beastsAfter, heroesAfter }] = await Promise.all([load('hunt/heroes.ts'), load('hunt/roster.ts'), load('game/campaign/road.ts'), load('game/story/epilogue.ts')]);
  const text = [], count = { 段: 0, 句: 0 };
  const act = (script, head) => {
    const mood = {};
    text.push(`### ${head}`, '', `事件 \`${script.event}\`・場景 ${script.place.set}`, '');
    script.lines.forEach(({ who, face, text: said, react, loud, picture, sky }, i) => {
      if (who) mood[who] = face ?? mood[who] ?? 'normal';
      const more = [loud && '大喊', picture && `劇情圖 ${picture}`, picture === null && '回到場景', sky !== undefined && `天色換成第 ${sky} 種`, ...Object.entries(react ?? {}).map(([id, now]) => `${heroes[id].name}變${moods[now]}`)].filter(Boolean);
      text.push(`${i + 1}. ${who ? `**${heroes[who].name}**（${moods[mood[who]]}）` : '*旁白*'}　${said}${more.length ? `　〔${more.join('、')}〕` : ''}`);
      count.句++;
    });
    text.push('');
    if (script.then) act(script.then, script.then.title + '（第二幕）'); else text.push(`> 略過時的前情：${script.recap}`, '');
  };
  const play = async id => { const { default: script } = await load(`game/story/scripts/${id}/index.ts`); count.段++; act(script, script.then ? script.title + '（第一幕）' : script.title); };
  text.push('## 第一章', ''); await play('prologue');
  let chapter = 1;
  for (const id of roadOrder) {
    if (road[id].chapter !== chapter) {
      chapter = road[id].chapter;
      text.push(`## ${['', '', '第二章', '第三章'][chapter]}`, '', chapter === 2 ? '炎蜥、九尾狐、帝蠍的順序由玩家選，下面只是其中一種。' : '天鵬、蛛后的順序由玩家選，兩隻都贏後才是白龍，再來是魔狼。', '');
      await play('chapter-' + chapter);
    }
    await play('before-' + id);
    text.push(`——（討伐${bosses[id].name}）——`, '');
    await play('after-' + id);
    if (road[id].joins) await play(road[id].joins);
  }
  text.push('## 結局', ''); await play('ending');
  text.push('## 片尾的相片', '', ...roadOrder.map(id => `- **${bosses[id].name}**　${beastsAfter[id]}`), ...Object.entries(heroesAfter).map(([id, said]) => `- **${heroes[id].name}**　${said}`), '');
  writeFileSync(out, [`# 全部對話（依遊戲順序）`, '', `共 ${count.段} 段、${count.句} 句。由 \`node art/story/dialogue.mjs\` 從劇本產生，要改請改劇本。`, '', ...text].join('\n'));
  console.log(`${count.段} 段、${count.句} 句`);
} finally { await server.close(); }
