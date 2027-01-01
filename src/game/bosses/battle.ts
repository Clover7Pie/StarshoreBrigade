// 首領在戰鬥畫面裡的一切：戰場、出招、身上會變的零件、標記和夥伴的說明。
// 每隻首領自己寫在 `src/game/bosses/<代號>/battle.ts`，戰鬥畫面只從這裡讀，不認識任何一隻首領。
// 開遊戲時就會載入，所以只放資料和幾行判斷，不要引用動作、素材或畫面的程式。欄位說明也寫在 art/bosses/README.md。
import type { Hero } from '../../hunt/heroes';
import type { BossId } from '../../hunt/roster';
import type { BattleState } from '../core/state';
import type { Note } from '../audio/score';

/** 一招在戰場上怎麼演。 */
export interface StrikeSpec {
  /** 播哪個動作（`actions/` 裡的檔名）。 */
  readonly action: string;
  /** 蓄力、揮下去各幾毫秒。動作檔照單獨觀賞的速度做，放進戰鬥要快得多，超過 1 秒玩家會覺得在等。 */
  readonly wind: number; readonly swing: number;
  /** 上方「下一招」的圖示，`ui/icons.svg` 裡的名稱。沒寫就用交叉的劍。 */
  readonly icon?: string;
}
/** 要全隊一起看的進度，畫在血條下面。 */
export type Part = { readonly kind: 'seat'; readonly seat: number; readonly done: boolean } | { /** 一格空位，有人做到就填上她的頭像。 */ readonly kind: 'slot'; readonly seat: number | null } | { readonly kind: 'card'; readonly color: number; readonly have: number; readonly goal: number };
export interface Teamwork {
  /** ui 圖示的名稱。 */
  readonly icon: string;
  /** 還差什麼；完成後是結果。一句話，10 字左右。 */
  readonly text: string;
  readonly done: boolean;
  readonly parts: readonly Part[];
  /** 圖示後面、還差的東西前面的字，例如「還差」。寫了就把每種顏色收成一格：小圖加還差幾張，湊滿打勾。 */
  readonly lead?: string;
  /** 最窄的手機放不下 `text` 時改寫這個：幾個字，後面可以接一個 ui 圖示。沒寫就只剩圖。 */
  readonly brief?: { readonly text: string; readonly icon?: string };
}
/** 全隊一起湊顏色，湊滿就把首領打下來。補幾張、會不會湊滿讀核心預覽的 `gathered`。 */
export interface Gather {
  /** 規則的名稱、湊滿之後會怎樣，各兩個字，例如「共鳴」「墜落」。 */
  readonly name: string; readonly fall: string;
  /** ui 圖示的名稱。 */
  readonly icon: string;
  /** 光的顏色：[亮, 主色, 暗]。 */
  readonly light: readonly [light: string, main: string, deep: string];
  /** 湊滿的那一刻、收招合力攻擊時喊的字。 */
  readonly shout: string; readonly finish: string;
  /** 收招合擊的數字前面寫什麼。 */
  readonly joint: string;
}
/** 夥伴說的一句話。每個存檔只說一次。 */
export interface Tip {
  /** 存檔裡的代號，同一隻首領裡不重複。 */
  readonly id: string;
  /** 什麼時候說。seat 是玩家操作的那一席，hero 是那一席的人。前面的先說，一次一句。 */
  when(state: BattleState, seat: number, hero?: Hero): boolean;
  /** 四個人各自的說法。由在場、還站著的夥伴說；一個人出戰時自己說。一句 16 字內。 */
  readonly say: Readonly<Record<Hero, string>>;
}
/** 玩家選起一張有標記的牌時說的：這張牌會怎樣。第一次由夥伴說 `say`（每個存檔一次），之後只在手牌上方寫 `tag`。 */
export interface Touch {
  /** 存檔裡的代號，和 `tips` 的不重複。兩個方向之類說的是同一件事，就用同一個代號。 */
  readonly id: string;
  /** 選到的這張有沒有這種標記。 */
  when(card: BattleState['rows'][number]['hand'][number], state: BattleState, seat: number): boolean;
  /** 短標籤，10 字內。前面的小圖是素材代號，沒寫就只有字。 */
  readonly tag: string; readonly chip?: string;
  /** 四個人各自的說法，一句 16 字內。 */
  readonly say: Readonly<Record<Hero, string>>;
}
/** 牌上標記的圖。 */
export interface MarkArt {
  /** 素材代號。 */
  readonly image: string;
  /** 擺在牌的哪裡：[左, 上, 寬, 高]，以整張牌為 100。可以比牌大一點，左右探出去最多 14，才不會碰到隔壁。 */
  readonly box: readonly [left: number, top: number, wide: number, tall: number];
  /** 標記自己消失、牌還在手上時，先變枯、掉下去再不見。沒寫就直接拿掉。 */
  readonly wilt?: true;
  /** 留到收招會扣血的標記：扣血那一刻在牌上爆開，先打掉就熄滅、掉下去，扣的血也另外標出來。沒寫就都沒有。 */
  readonly blast?: Blast;
  /** 把整張牌封住的標記：點了會搖一下，這一招打得掉時先裂開，打掉那一刻碎一地。沒寫就都沒有。 */
  readonly casing?: Casing;
}
/** 封住牌的標記怎麼演。會破幾張一律讀核心預覽的 `freed`。 */
export interface Casing {
  /** 打破時寫的兩個字，例如「破冰」。 */
  readonly name: string;
  /** 快要破的樣子，擺法和 `image` 相同；標籤旁邊的小圖。素材代號。 */
  readonly crack: string; readonly chip: string;
  /** 碎片的顏色，由亮到暗五個。 */
  readonly bits: readonly [string, string, string, string, string];
}
/** 會帶著牌移動的一段（流沙）：範圍鋪在牌底下，配完第一對，還留在上面的牌往箭頭的方向移一格。箭頭的圖寫在 `marks`，移到哪裡一律讀核心排好的手牌。 */
export interface Flow {
  /** 兩個字的名稱，例如「流沙」。 */
  readonly name: string;
  /** 規則的標記圖示 → 往哪邊移：-1 往左、1 往右。 */
  readonly ways: Readonly<Record<string, -1 | 1>>;
  /** 兩端的坑、文字旁邊的小圖，素材代號。 */
  readonly pit: string; readonly chip: string;
}
/** 兩張牌用一條絲連著，消掉一端另一端也會消：牌角畫絲結，寫對方是誰、連著什麼牌，絲拉到隊友的頭像。誰連著誰讀戰況的 `mark.link`，帶動誰、幾連讀核心預覽的 `linked`。 */
export interface Web {
  /** 兩個字的名稱，例如「蛛絲」。 */
  readonly name: string;
  /** 第 1～4 條的顏色和線的樣子（SVG 的虛線寫法，空字串是實線）。顏色避開四種屬性，樣子也要不同，分不出顏色的人還能看線。 */
  readonly silk: readonly (readonly [color: string, dash: string])[];
}
/** 會爆開的標記怎麼演。扣幾血一律讀核心的 `markLoss` 和扣血那一步的 `extra`。 */
export interface Blast {
  /** 唸給螢幕閱讀器和寫在大字上的名稱，兩三個字。 */
  readonly name: string;
  /** 小圖，素材代號：點著的、熄掉的。 */
  readonly icon: string; readonly spent: string;
  /** 從牌的哪裡爆開：[橫, 直]，以整張牌為 100。 */
  readonly at: readonly [x: number, y: number];
  /** 火光的顏色：[亮, 主色, 暗]。 */
  readonly light: readonly [light: string, main: string, deep: string];
}
/** 打掉有標記的牌、首領因此回血時怎麼演：東西從那張牌飛到首領身上，到了才亮起來、寫補幾血。 */
export interface Mend {
  /** 飛過去的東西，素材代號。也是「＋N」標籤前面的小圖。 */
  readonly image: string;
  /** 光的顏色：[亮, 主色, 暗]。 */
  readonly light: readonly [light: string, main: string, deep: string];
  /** 到的時候身上散出來的碎片（葉子之類）：[亮, 暗]。 */
  readonly bits: readonly [string, string];
}
/** 天上有一顆月亮，幾個人各打中一下就會碎；沒碎就在收招時砸下來。戰場要有 `moon`。誰打中、碎了沒、扣幾血一律讀戰況和核心預覽的 `moon`、`roar`。 */
export interface MoonRule {
  /** ui 圖示的名稱。 */
  readonly icon: string;
  /** 打裂、打碎的說法：場上的大字、預覽標籤上的兩個字。 */
  readonly crack: { readonly shout: string; readonly tag: string }; readonly shatter: { readonly shout: string; readonly tag: string };
  /** 光的顏色：[亮, 主色, 暗]。 */
  readonly light: readonly [light: string, main: string, deep: string];
  /** 打裂、打碎、砸到地上的聲音。 */
  readonly sounds: Readonly<Record<'crack' | 'shatter' | 'crash', readonly Note[]>>;
}
/** 一種天象：名稱、哪幾種牌打得更重、多幾 %，和畫面用的圖。 */
export interface Sky {
  readonly tone: 'sun' | 'moon'; readonly name: string;
  readonly colors: readonly number[]; readonly percent: number;
  /** 小圖、套在牌上的光框，素材代號。 */
  readonly icon: string; readonly light: string;
}
/** 這一波和下一波的天象。 */
export interface Forecast { readonly now: Sky; readonly next: Sky }
/** 特殊機制在畫面上的樣子。全部選填，只看傳進來的戰況，演出途中的戰況也適用。 */
export interface Mechanic {
  /** 一席一席打掉的零件：掉了就摔到地上，不再成立時長回來。零件要寫進骨架的 `plates`。 */
  readonly plates?: {
    /** 這一席對應哪幾片。me 是玩家操作的席位，crew 是幾個人出戰。 */
    own(seat: number, me: number, crew: number): readonly string[];
    /** 這一席的打掉了沒。打中的那一刻才會問。 */
    off(state: BattleState, seat: number): boolean;
  };
  /** 整隻換一種待機（例如墜落在地）：回傳動作的檔名，平常回傳 `idle`。 */
  stance?(state: BattleState): string;
  /** 血條下面的一條：誰做到了、還差什麼。 */
  progress?(state: BattleState, seat: number): Teamwork | null;
  /** 手牌上緣兩次配對的記號：這一對打下去會怎樣，例如 `['−10%', '＋10%']`。say 是唸給螢幕閱讀器的。 */
  pairs?(state: BattleState, seat: number): { readonly tags: readonly [first: string, second: string]; readonly say: string } | null;
  /** 全隊一起湊顏色。沒寫就沒有。 */
  readonly gather?: Gather;
  /** 要打碎的月亮。沒寫就沒有。 */
  readonly moon?: MoonRule;
  readonly tips?: readonly Tip[];
  /** 選到有標記的牌時的說明。整張封住、選不起來的標記不寫，點了本來就會說為什麼。 */
  readonly touch?: readonly Touch[];
  /** 規則的標記圖示 → 自己的圖。沒寫的照樣直接印圖示。 */
  readonly marks?: Readonly<Record<string, MarkArt>>;
  /** 有一段牌會被帶著移動。沒寫就沒有。 */
  readonly flow?: Flow;
  /** 牌和牌用絲連著。沒寫就沒有。 */
  readonly web?: Web;
  /** 首領會回血時的演出。沒寫就只亮一圈光。 */
  readonly mend?: Mend;
  /** 每一波輪流換的天象：0 日蝕、1 月蝕。寫了之後，開波的同一刻戰場、首領身上的記號一起換，約 0.8 秒。沒寫就都不換。 */
  sky?(state: BattleState): 0 | 1;
  /** 這一波、下一波哪幾種牌打得更重。寫了之後，首領名字右邊多一條、加強的牌套上光框、預覽寫「威力↑」。打贏之後回傳 null。沒寫就都沒有。 */
  weather?(state: BattleState): Forecast | null;
}
/** 三段大場面各在第幾毫秒發生什麼。只寫和平常不同的，平常的在 `show/foe.ts` 的 `beats`。 */
export interface Pace {
  /** land 落地、roar 開始咆哮、done 咆哮完、over 整段動作播完；leave 是咆哮幾毫秒後鏡頭開始回到隊伍。 */
  readonly enter: { readonly land: number; readonly roar: number; readonly done: number; readonly over: number; readonly leave?: number };
  /** burst 炸開、換成下一階的樣子，done 站穩；leave 是炸開幾毫秒後鏡頭開始回到隊伍。 */
  readonly evolve: { readonly burst: number; readonly done: number; readonly leave?: number };
  /** core 是核心衝出來、land 倒地、calm 平靜下來、fly 核心開始飛向隊伍、home 飛到。 */
  readonly defeat: { readonly core: number; readonly land: number; readonly calm: number; readonly fly: number; readonly home: number; readonly over: number };
}
/** 大場面的鏡頭：frame 是首領身上 2 公尺高的地方放在畫面的 [橫, 直]，by 是推近多少，0～1。 */
export interface Closeup { readonly frame: readonly [u: number, v: number]; readonly by: number }
export interface BossBattleDef {
  /** 戰場：`src/game/stage/sets/<代號>`，要有 `battle` 鏡位。 */
  readonly set: string;
  /** 站在戰場上時，腳底到最高點幾公尺。角色 2.4；頭不能碰到血條，也不能擋住玩家。 */
  readonly tall: number;
  /** 飛著的首領：各種站法的頭頂在整隻的幾成高（0～1，站法的名字同 `mechanic.stance`，打贏後是 `calm`）。矮畫面會把整隻往下挪，頭剛好露在血條下面。沒寫就站在地上不動。 */
  readonly crown?: Readonly<Record<string, number>>;
  /** 站在地上的大傢伙：眉毛在第一階全身的幾成高（0～1）。畫面太矮、眼睛會被血條蓋住時，先往下站半公尺，還不夠再縮小。沒寫就不管。 */
  readonly brow?: number;
  /** 四招怎麼演，照階段的順序寫。要拿某一階的用 `strikeOf`：規則裡的招式代號可能重複，也可能和這裡的名字不同。 */
  readonly strikes: Readonly<Record<string, StrikeSpec>>;
  /** 打中時飛出的碎片是什麼顏色：[亮, 暗]。 */
  readonly shell: readonly [string, string];
  /** 被打倒時離開身體的核心：[亮面, 主色, 暗面]。沒寫是藍色。 */
  readonly core?: readonly [light: string, main: string, deep: string];
  /** 第五種牌的牌面，素材代號。沒寫就用共用的那一張。 */
  readonly card?: string;
  readonly mechanic?: Mechanic;
  /** 大場面比平常長的首領，自己的時間。 */
  readonly pace?: Partial<Pace>;
  /** 大場面自己的鏡頭：enter 咆哮時、evolve 換階時、defeat 平靜下來之後慢慢靠近牠。沒寫的照平常。 */
  readonly closeups?: { readonly enter?: Closeup; readonly evolve?: Closeup; readonly defeat?: Closeup };
  /** 打倒後天空停在第幾階（0～3），接著演的劇情也要用同一階。沒寫是 0，回到最平靜的樣子。結局看過之後再打贏一律是 0。 */
  readonly calmSky?: number;
  /** 自己的聲音：換階炸開時、最後被打倒時、換天象時。沒寫就只有平常的。 */
  readonly voice?: { evolve?(to: number): readonly Note[]; readonly last?: { /** 被打倒的第幾毫秒，和 `pace.defeat` 同一個時鐘。跳過就不播。 */ readonly at: number; readonly notes: readonly Note[] }; sky?(moon: 0 | 1): readonly Note[] };
}

const found = import.meta.glob<BossBattleDef>('./*/battle.ts', { eager: true, import: 'default' });
const defs = new Map(Object.entries(found).map(([path, def]) => [path.split('/')[1]!, def]));
export const battleOf = (boss: BossId): BossBattleDef => defs.get(boss)!;
/** 第幾階（0～3）的那一招怎麼演。 */
export const strikeOf = (boss: BossId, form: number): StrikeSpec | undefined => Object.values(battleOf(boss).strikes)[form];
/** 打倒後天空停在第幾階。`ended` 是結局看過了沒。 */
export const skyAfter = (boss: BossId, ended: boolean) => ended ? 0 : battleOf(boss).calmSky ?? 0;
export const battleIds = () => [...defs.keys()];
