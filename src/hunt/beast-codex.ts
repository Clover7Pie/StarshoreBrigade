import './beast-codex.css';
import { commissions } from './commissions';
import type { HuntRecord } from './progress';
import { huntAccess } from './records';
import { bosses, elements, type BossId } from './roster';
import { recipe } from './skills';

const accessLabels = {
  unknown: '尚未遭遇',
  basic: '基本圖鑑',
  complete: '完整圖鑑',
} as const;

const count = (value: number | null, unit: string) => value === null ? '尚無紀錄' : value + ' ' + unit;

function fields(rows: [string, string][]) {
  return rows.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('');
}

function records(record: HuntRecord) {
  return '<dl class="codexRecords">' + fields([
    ['討伐成功', count(record.wins, '次')],
    ['最快通關', count(record.fastest, '波')],
    ['最高連消', count(record.best || null, '連')],
    ['無傷討伐', count(record.flawless, '次')],
    ['跳階擊殺', count(record.skips, '次')],
  ]) + '</dl>';
}

function details(id: BossId, record: HuntRecord, form: number) {
  const boss = commissions.get(id)!;
  const { codex, passive } = huntAccess(record);
  const head = '<header><h2>' + boss.name + '</h2><span>' + accessLabels[codex] + '</span></header>';
  if (codex === 'unknown') return head + '<p>首次遭遇後開放棲息地、弱抗與戰績。</p>';
  const weaponStatus = record.owned ? '已持有' :
    record.ore >= recipe.ore && record.core >= recipe.core ? '可鍛造' : '未製作';
  const passiveStatus = passive ? '已解鎖' : '再勝 ' + (3 - record.wins) + ' 次解鎖';
  const basic = '<dl class="codexFacts">' + fields([
    ['棲息地', boss.place],
    ['屬性', '弱點 ' + elements[boss.weak] + '　抗性 ' + elements[boss.resist]],
    ['專屬武器', boss.blade + '・' + weaponStatus],
    ['討伐被動', boss.passive + '・' + passiveStatus],
  ]) + '</dl>' + records(record);
  if (codex === 'basic') return head + basic + '<p>首勝後開放故事與四階招式。</p>';

  const { title, line } = boss.moves[form];
  const story = boss.story.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const stages = boss.forms.map((name, i) =>
    '<button data-go="codexForm" data-form="' + i + '" aria-pressed="' + (form === i) +
    '">第 ' + (i + 1) + ' 階 <span>' + name + '</span></button>').join('');
  return head + '<div class="codexFull"><div>' +
    '<div class="codexForms" role="group" aria-label="四階造型">' + stages + '</div>' +
    '<figure class="codexStage">' + commissions.bossPortrait(id, form) +
    '<figcaption><b>' + title + '</b>' + (line === title ? '' : '<span>' + line + '</span>') +
    '</figcaption></figure></div><div class="codexText"><p class="codexStory">' + story + '</p>' +
    basic + '</div></div>';
}

export function beastCodex(save: Record<BossId, HuntRecord>, id: BossId, form: number) {
  const list = commissions.ids.map(key =>
    '<button data-go="codexBoss" data-kind="' + key + '" aria-pressed="' + (id === key) + '">' +
    '<b>' + bosses[key].name + '</b><small>' + accessLabels[huntAccess(save[key]).codex] + '</small></button>'
  ).join('');
  return '<section class="beastCodex" aria-label="魔獸圖鑑">' +
    '<div class="codexList" role="group" aria-label="選擇魔獸">' + list + '</div>' +
    '<article class="codexDetail" data-kind="' + id + '" aria-live="polite">' +
    details(id, save[id], form) + '</article></section>';
}
