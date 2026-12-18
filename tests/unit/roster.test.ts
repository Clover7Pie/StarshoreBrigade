import { describe, expect, it } from 'vitest';
import { commissions, createCommissions, type BossPackage } from '../../src/hunt/commissions';
import crab from '../../src/hunt/bosses/crab';
import dragon from '../../src/hunt/bosses/dragon';
import { restoreProgress } from '../../src/hunt/progress';
import { bossIds, bosses } from '../../src/hunt/roster';

describe('十獸名冊', () => {
  it('新進度的十份委託依規格對應棲息地、弱抗、終階牌、四階招式、武器與討伐被動', () => {
    const suits = ['火', '冰', '雷', '暗'];
    expect(bossIds.map(id => {
      const boss = bosses[id];
      return [id, boss.name, boss.place, suits[boss.weak], suits[boss.resist], boss.fifth,
        ...boss.moves.map(move => move.title), boss.blade, boss.art, boss.passive].join(' ');
    })).toEqual([
      'crab 潮甲巨蟹 赤礁淺灘 雷 火 潮 雙鉗交擊 漲潮浪湧 深海漩渦 怒潮崩岸 赤潮劍 並斬 堅硬甲殼',
      'dragon 月冠白龍 月冠海崖 火 雷 星 翼掃 星霜吐息 滿月咆哮 月蝕咆哮 月華劍 穿月 月光追擊',
      'lava 熔獄炎蜥 熔岩火山 冰 火 熔 火星飛濺 熔岩吐息 火山噴發 煉獄大爆發 煉獄劍 獄炎 熔岩之心',
      'frost 霜鏡九尾狐 永凍雪原 火 冰 鏡 霜牙 冰鏡幻術 九尾吹雪 絕對零度 霜鏡劍 鏡花 寒霜結界',
      'forest 森冠巨鹿 遠古森林 暗 雷 芽 萌芽 蔓生 古樹甦醒 萬物復甦 翠森劍 森羅 生命祝福',
      'thunder 雷鳴天鵬 暴風山巔 冰 雷 羽 雷羽 雷雲風暴 萬雷轟頂 天罰神雷 天雷劍 雷火 雷霆充能',
      'sand 金沙帝蠍 流沙遺跡 暗 火 砂 沙塵 流沙漩渦 黃金沙暴 沙海大葬 金沙劍 破砂 沙漠獵手',
      'silk 幽絲蛛后 地底洞窟 火 暗 絲 牽絲 捕獵蛛網 命運纏繞 千絲萬劫 幽蛛劍 影縛 命運共鳴',
      'stone 蒼岩玄龜 浮空岩島 雷 冰 岩 岩甲 山岳之盾 大地守護 不動神山 玄武劍 震嶽 不動如山',
      'eclipse 蝕日魔狼 黯月荒原 雷 暗 蝕 暮色降臨 血月狼嚎 黑日降臨 永恆日蝕 蝕日劍 日月 孤狼之魂',
    ]);
  });

  it('只開放已備妥的委託，獨立加入炎蜥仍保留兩場原委託與正確的報酬', () => {
    const board = createCommissions([crab, dragon, {
      id: 'lava', story: '結晶在背上燃燒。', portrait: '<svg><path d="M0 0L1 1"/></svg>',
      battle: { mark: 'bomb' },
    }]);
    expect(board.ids).toEqual(['crab', 'dragon', 'lava']);
    expect(board.get('lava')).toMatchObject({
      name: '熔獄炎蜥', blade: '煉獄劍', story: '結晶在背上燃燒。', battle: { mark: 'bomb' },
    });
    expect(board.get('dragon')).toMatchObject({ name: '月冠白龍', core: '月華核心' });
    expect(board.get('crab')).toMatchObject({ name: '潮甲巨蟹', core: '赤潮核心' });
    expect(board.get('frost')).toBeUndefined();
    expect(board.get('unknown')).toBeUndefined();
  });

  it('未備妥圖像或故事的委託不顯示，也不能從討伐入口取得其他對手', () => {
    const board = createCommissions([
      { id: 'frost', story: '九尾狐躲進了冰鏡。', portrait: ' ', battle: { mark: 'ice' } },
      { id: 'silk', story: '', portrait: '<svg/>', battle: { mark: 'thread' } },
      { id: 'unknown', story: '無效委託', portrait: '<svg/>', battle: {} } as unknown as BossPackage,
    ]);
    expect(board.ids).toEqual([]);
    expect(board.get('frost')).toBeUndefined();
    expect(board.get('silk')).toBeUndefined();
    expect(board.get('unknown')).toBeUndefined();
    expect(board.get('crab')).toBeUndefined();
    expect(board.get('dragon')).toBeUndefined();
  });

  it('有分階戰場的委託直接提供港口縮圖及各階圖鑑，不必另做立繪', () => {
    const board = createCommissions([{
      id: 'lava', story: '結晶在背上燃燒。', battle: { mark: 'bomb' },
      stage: {
        body: form => `<circle cx="700" cy="150" r="${[20, 40, 60, 80][form]}"/>`,
        background: () => '<rect width="1000" height="350"/>', color: '#ff7530',
      },
    }]);
    expect(board.ids).toEqual(['lava']);
    expect(restoreProgress({ target: 'unknown' }, board.ids).target).toBe('lava');
    expect(board.get('lava')?.portrait).toBe(board.bossPortrait('lava', 0));
    expect(board.bossPortrait('lava', 3)).toContain('r="80"');
    for (const id of board.ids) {
      expect(new Set([0, 1, 2, 3].map(i => board.bossPortrait(id, i))).size).toBe(4);
    }
  });

  it('正式委託由同一個入口裝入巨蟹、白龍與其他已完成首領', () => {
    expect(commissions.get('crab')).toMatchObject(crab);
    expect(commissions.get('dragon')).toMatchObject(dragon);
    expect(commissions.get('lava')?.id).toBe('lava');
  });
});
