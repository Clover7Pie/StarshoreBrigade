import './passive-picker.css';
import { bosses, type BossId } from './roster';
import { huntAccess } from './records';
import { passiveFor, passiveIds, passiveName } from './passives';

type Records = Record<BossId, { seen: boolean; wins: number }>;

export function passiveSlot(current: string | null) {
  return '<button id="passiveSlot" data-go="passive" aria-haspopup="dialog">' +
    '討伐被動 <b>' + passiveName(current) + '</b><span aria-hidden="true">›</span></button>';
}

export function choosePassive(player: string, current: string | null, records: Records, equip: (id: BossId | null) => void) {
  const picker = document.createElement('dialog');
  picker.id = 'passivePicker';
  picker.setAttribute('aria-labelledby', 'passiveTitle');
  const options = passiveIds.map(id => {
    const record = records[id], active = current === id, unlocked = huntAccess(record).passive;
    const state = active ? '✓ 裝備中' : unlocked ? '可裝備' : '再勝 ' + (3 - record.wins) + ' 次解鎖';
    return '<button value="' + id + '" aria-pressed="' + active + '"' + (unlocked ? '' : ' disabled') + '>' +
      '<span>' + bosses[id].name + '<strong>' + state + '</strong></span>' +
      '<b>' + passiveName(id) + '</b>' + passiveFor(id)!.effect + '</button>';
  });
  picker.innerHTML = '<form method="dialog"><header><h2 id="passiveTitle">討伐被動・' + player + '</h2>' +
    '<button autofocus value="back">返回</button></header>' +
    '<p>討伐同一首領成功 3 次即可解鎖。每人可另裝一項，隊友能共用。</p>' +
    '<div>' + options.join('') + '</div>' +
    '<button value="none"' + (current ? '' : ' disabled') + '>卸下討伐被動</button></form>';
  document.body.append(picker);
  // 在按下選項時同步存檔。close 事件等下一幀才派送，立刻重整可能略過它。
  picker.querySelector('form')!.addEventListener('submit', event => {
    event.preventDefault();
    const value = event.submitter?.getAttribute('value');
    picker.close();
    if (value === 'none') return equip(null);
    const picked = passiveFor(value);
    if (picked && huntAccess(records[picked.id]).passive) equip(picked.id);
  });
  picker.addEventListener('close', () => picker.remove(), { once: true });
  picker.showModal();
}
