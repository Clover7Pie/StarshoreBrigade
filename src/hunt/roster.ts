// 委託、戰場、工坊及圖鑑共用的固定資料。牌色沿用手牌上的數字。
export const elements = ['火', '冰', '雷', '暗'] as const;
const [fire, ice, thunder, dark] = [0, 1, 2, 3] as const;
type Element = typeof fire | typeof ice | typeof thunder | typeof dark;
type Four<T> = readonly [T, T, T, T];
type Move = { id: string; title: string; short: string; line: string };
type Boss = {
  name: string; short: string; place: string; weak: Element; resist: Element; fifth: string;
  blade: string; art: string; passive: string; ore: string; core: string; hint: string;
  forms: Four<string>; moves: Four<Move>;
};

// 尚未接上演出的首領先以招式名稱作預告。
function stages(id: string, forms: Four<string>, titles: Four<string>) {
  const move = (i: number) => ({ id: id + (i + 1), title: titles[i], short: forms[i], line: titles[i] });
  return { forms, moves: [move(0), move(1), move(2), move(3)] as const };
}

export const bosses = {
  crab: {
    name: '潮甲巨蟹', short: '巨蟹', place: '赤礁淺灘', weak: thunder, resist: fire, fifth: '潮',
    blade: '赤潮劍', art: '並斬', passive: '堅硬甲殼', ore: '潮甲', core: '赤潮核心',
    hint: '單招達到 4 連就能震碎牌陣，削弱巨蟹的下一波攻勢。',
    forms: ['淺灘', '漲潮', '巨浪', '怒海'],
    moves: [
      { id: 'pincer', short: '雙鉗', title: '雙鉗交擊', line: '雙鉗從左右夾入' },
      { id: 'surf', short: '潮湧', title: '漲潮浪湧', line: '潮浪由下向上湧起' },
      { id: 'eddy', short: '漩渦', title: '深海漩渦', line: '漩渦捲起中央的牌' },
      { id: 'breaker', short: '怒潮', title: '怒潮崩岸', line: '兩道巨浪相撞' },
    ],
  },
  dragon: {
    name: '月冠白龍', short: '白龍', place: '月冠海崖', weak: fire, resist: thunder, fifth: '星',
    blade: '月華劍', art: '穿月', passive: '月光追擊', ore: '月鱗', core: '月華核心',
    hint: '咆哮時，兩人各打出 4 連或追擊，就能合力破月；獨自出戰打中一次就破。',
    forms: ['初月', '霜月', '滿月', '月蝕'],
    moves: [
      { id: 'wind', short: '翼掃', title: '翼掃', line: '上、下兩道風刃' },
      { id: 'ice', short: '吐息', title: '星霜吐息', line: '寒霜沿錐形擴散' },
      { id: 'moon', short: '咆哮', title: '滿月咆哮', line: '月輪即將墜落' },
      { id: 'moon', short: '月蝕', title: '月蝕咆哮', line: '蝕月即將墜落' },
    ],
  },
  lava: {
    name: '熔獄炎蜥', short: '炎蜥', place: '熔岩火山', weak: ice, resist: fire, fifth: '熔',
    blade: '煉獄劍', art: '獄炎', passive: '熔岩之心', ore: '熔晶', core: '煉獄核心',
    hint: '先消掉炸彈。收招時每顆扣 1 血，每波最多扣 2 血。',
    ...stages('lava', ['火星', '熔岩', '噴發', '煉獄'], ['火星飛濺', '熔岩吐息', '火山噴發', '煉獄大爆發']),
  },
  frost: {
    name: '霜鏡九尾狐', short: '九尾狐', place: '永凍雪原', weak: fire, resist: ice, fifth: '鏡',
    blade: '霜鏡劍', art: '鏡花', passive: '寒霜結界', ore: '冰尾', core: '霜鏡核心',
    hint: '冰封牌不能直接配對。用連消或援護斬破冰。',
    forms: ['霜牙', '冰鏡', '吹雪', '零度'],
    moves: [
      { id: 'frost1', short: '霜牙', title: '霜牙', line: '撕開寒霧，每排凍結 1 張牌' },
      { id: 'frost2', short: '冰鏡', title: '冰鏡幻術', line: '冰鏡交錯，每排凍結 2 張牌' },
      { id: 'frost3', short: '吹雪', title: '九尾吹雪', line: '九尾掀起雪浪，每排凍結 3 張牌' },
      { id: 'frost4', short: '零度', title: '絕對零度', line: '極光折入冰鏡，每排凍結 4 張牌並加入鏡牌' },
    ],
  },
  forest: {
    name: '森冠巨鹿', short: '巨鹿', place: '遠古森林', weak: dark, resist: thunder, fifth: '芽',
    blade: '翠森劍', art: '森羅', passive: '生命祝福', ore: '森角', core: '翠森核心',
    hint: '每消掉一顆種子，巨鹿回復 2 血。留到收招就會枯萎。',
    ...stages('forest', ['萌芽', '蔓生', '甦醒', '復甦'], ['萌芽', '蔓生', '古樹甦醒', '萬物復甦']),
  },
  thunder: {
    name: '雷鳴天鵬', short: '天鵬', place: '暴風山巔', weak: ice, resist: thunder, fifth: '羽',
    blade: '天雷劍', art: '雷火', passive: '雷霆充能', ore: '雷羽', core: '天雷核心',
    hint: '全隊合力消齊指定顏色，讓天鵬墜落，收招時追加合擊。',
    forms: ['雷羽', '雷雲', '萬雷', '天罰'],
    moves: [
      { id: 'thunder1', short: '雷羽', title: '雷羽', line: '雷翅捲風，指定 2 色各 1 張' },
      { id: 'thunder2', short: '雷雲', title: '雷雲風暴', line: '雙翼引來雷雲，指定 3 色各 1 張' },
      { id: 'thunder3', short: '萬雷', title: '萬雷轟頂', line: '雷光交錯落地，指定 3 色各 2 張' },
      { id: 'thunder4', short: '天罰', title: '天罰神雷', line: '雷環覆蓋山巔，指定 4 色各 2 張並加入羽牌' },
    ],
  },
  sand: {
    name: '金沙帝蠍', short: '帝蠍', place: '流沙遺跡', weak: dark, resist: fire, fifth: '砂',
    blade: '金沙劍', art: '破砂', passive: '沙漠獵手', ore: '金螯', core: '金沙核心',
    hint: '第一對連消結束，流沙範圍內的牌會循箭頭移動一格。',
    forms: ['沙塵', '流沙', '沙暴', '沙海'],
    moves: [
      { id: 'sand1', short: '沙塵', title: '沙塵', line: '尾刺挑動沙層，每排標記 4 張' },
      { id: 'sand2', short: '流沙', title: '流沙漩渦', line: '流沙沒過石磚，每排標記 6 張' },
      { id: 'sand3', short: '沙暴', title: '黃金沙暴', line: '三支尾針揚起金砂，每排標記 8 張' },
      { id: 'sand4', short: '沙海', title: '沙海大葬', line: '沙海吞沒遺跡，每排標記 10 張並加入砂牌' },
    ],
  },
  silk: {
    name: '幽絲蛛后', short: '蛛后', place: '地底洞窟', weak: fire, resist: dark, fifth: '絲',
    blade: '幽蛛劍', art: '影縛', passive: '命運共鳴', ore: '幽絲', core: '幽蛛核心',
    hint: '消掉連著絲的牌，隊友那一端也會一起消，還能幫她接出連消。',
    forms: ['牽絲', '蛛網', '纏繞', '千絲'],
    moves: [
      { id: 'silk1', short: '牽絲', title: '牽絲', line: '一條蛛絲拉住兩排手牌' },
      { id: 'silk2', short: '蛛網', title: '捕獵蛛網', line: '蛛后布下兩條跨排蛛絲' },
      { id: 'silk3', short: '纏繞', title: '命運纏繞', line: '魔眼鎖定獵物，牽起三條跨排蛛絲' },
      { id: 'silk4', short: '千絲', title: '千絲萬劫', line: '洞窟結滿蛛網，四條蛛絲與絲牌一同落下' },
    ],
  },
  stone: {
    name: '蒼岩玄龜', short: '玄龜', place: '浮空岩島', weak: thunder, resist: ice, fifth: '岩',
    blade: '玄武劍', art: '震嶽', passive: '不動如山', ore: '岩甲', core: '玄武核心',
    hint: '第一對破甲時傷害較低。把強攻留給第二對或追擊。',
    forms: ['岩甲', '山盾', '大地', '神山'],
    moves: [
      { id: 'stone1', short: '岩甲', title: '岩甲', line: '岩甲合攏，第一對減傷 10%' },
      { id: 'stone2', short: '山盾', title: '山岳之盾', line: '山脈護住軀體，第一對減傷 20%' },
      { id: 'stone3', short: '大地', title: '大地守護', line: '岩層隆起，第一對減傷 30%' },
      { id: 'stone4', short: '神山', title: '不動神山', line: '島嶼聚作神山，第一對減傷 40% 並加入岩牌' },
    ],
  },
  eclipse: {
    name: '蝕日魔狼', short: '魔狼', place: '黯月荒原', weak: thunder, resist: dark, fifth: '蝕',
    blade: '蝕日劍', art: '日月', passive: '孤狼之魂', ore: '黑鬃', core: '蝕日核心',
    hint: '天象每波交替。日蝕強化火、雷，月蝕強化冰、暗。',
    forms: ['暮色', '血月', '黑日', '日蝕'],
    moves: [
      { id: 'eclipse1', short: '暮色', title: '暮色降臨', line: '灰燼沿地面升起，天象屬性增傷 10%' },
      { id: 'eclipse2', short: '血月', title: '血月狼嚎', line: '狼嚎喚醒蝕輪，天象屬性增傷 15%' },
      { id: 'eclipse3', short: '黑日', title: '黑日降臨', line: '黑焰壓過餘光，天象屬性增傷 20%' },
      { id: 'eclipse4', short: '日蝕', title: '永恆日蝕', line: '日月兩輪交疊，天象屬性增傷 25% 並加入蝕牌' },
    ],
  },
} as const satisfies Record<string, Boss>;

export type BossId = keyof typeof bosses;
export const bossIds = Object.keys(bosses) as BossId[];
