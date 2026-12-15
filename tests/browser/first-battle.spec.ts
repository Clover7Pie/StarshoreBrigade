import { readFile } from 'node:fs/promises';
import { expect, type Locator } from '@playwright/test';
import { createBattle, importReplay, type LocalBattle } from '../../src/session/local';
import { routes, playStep, seed } from '../first-battle';
import { controls, start } from './controls';
import { test } from './site';

async function checkBoard(hero: Locator, boss: Locator, state: ReturnType<LocalBattle['read']>) {
  const {player:p, dragon:d} = state;
  for (const value of [`${p.hp} / 6`, `第 ${p.time} 格`, `護甲 ${p.shield}`,
    `${p.hand.length} / ${p.capacity}`]) await expect(hero.getByText(value,{exact:true})).toBeVisible();
  await expect(hero).toContainText(`復活 ${state.revives} 次`);
  for (const value of [`${d.hp} / 60`, `第 ${d.time} 格`, `第 ${d.phase+1} 階`,
    `${d.hand.length} / ${d.capacity}`]) await expect(boss.getByText(value,{exact:true})).toBeVisible();
  await expect(boss.getByLabel('白龍手牌順序')).toHaveText(d.hand.map(c => c.element).join(''));
}

for (const outcome of ['victory','defeat'] as const) {
  const label = outcome === 'victory' ? '討伐成功' : '討伐失敗';
  test('60 血首戰逐次操作、下載及離線逐步回放 · '+label, async ({page},info) => {
    test.setTimeout(90_000);
    await start(page,{seed});
    const {press,card,cast,button,player,dragon,rows} = controls(page,info.project.use.hasTouch);
    const game = createBattle({ battleId:'reference',seed });
    await checkBoard(player,dragon,game.read());
    for (const [i,input] of routes[outcome].entries()) {
      await test.step(`指令 ${i+1} · ${input}`,async () => {
        if (Array.isArray(input)) {
          for (const n of input) await press(card(n));
          await press(cast);
        } else if (input === '凝氣' || input === '等待') await press(button(new RegExp('^'+input)));
        else await press(page.getByRole('region',{name:'選擇強化'}).getByRole('button',{name:new RegExp(input)}));
        const result = playStep(game,input);
        if (!result.ok) throw Error(result.reason);
        await expect(rows).toHaveCount(result.events.at(-1)!.seq);
        await checkBoard(player,dragon,result.state);
        for (const e of result.events) {
          const row = rows.nth(e.seq-1);
          await expect(row).toHaveAttribute('data-seq',String(e.seq));
          await expect(row).toContainText((e.actor === 'player' ? '女劍士' : '白龍')+' · '+e.name);
          await expect(row).toContainText('付款 '+(e.paid.map(c => c.element).join('') || '無'));
          if (e.forecast) await expect(row).toContainText('預告 '+e.forecast);
        }
      });
    }
    await expect(rows.last()).toContainText(label);
    await expect(page.locator('#turn')).toHaveText(label);
    const history = await rows.allTextContents();
    const download = page.waitForEvent('download');
    await press(button('匯出戰報'));
    const path = await (await download).path();
    const verified = importReplay(await readFile(path,'utf8'));
    const live = await rows.evaluateAll(items => items.map(item => (item as HTMLElement).dataset));
    // 瀏覽器為每局與每筆指令另發編號。除了這兩個欄位，所有事件資料必須完全一致。
    expect(verified.events()).toEqual(game.events().map((event,i) => ({
      ...event, battleId:live[i].battle, commandId:live[i].command,
    })));
    expect(verified.stats).toEqual(game.replay().stats);
    expect(verified.at(verified.length).outcome).toBe(outcome);

    await page.context().setOffline(true);
    const picker = page.waitForEvent('filechooser');
    await press(button('匯入戰報'));
    await (await picker).setFiles(path);
    const dialog = page.getByRole('dialog',{name:'戰報回放'});
    await expect(dialog).toContainText(`已重算 ${history.length} 步，全部一致`);
    const hero = dialog.getByRole('region',{name:'回放女劍士'});
    const boss = dialog.getByRole('region',{name:'回放白龍'});
    await checkBoard(hero,boss,verified.at(0));
    for (const [i,text] of history.entries()) {
      await press(dialog.getByRole('button',{name:'下一步'}));
      expect(await dialog.getByRole('listitem').textContent(),'第 '+(i+1)+' 步').toBe(text);
      await checkBoard(hero,boss,verified.at(i+1));
    }
    await press(dialog.getByRole('button',{name:'統計'}));
    await expect(dialog).toContainText('全場統計 · '+label);
    await expect(dialog).toContainText(`白龍攻擊 ${verified.stats.attacks} · 白龍凝氣 ${verified.stats.dragonCharges}`);
    await expect(dialog).toContainText('守護、守護、爆發');
    await press(dialog.getByRole('button',{name:'返回戰鬥'}));
    expect(await rows.allTextContents()).toEqual(history);
    await checkBoard(player,dragon,game.read());
  });
}
