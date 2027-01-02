import type { Group } from 'three';
import type { Stage } from '../../stage/stage';
import type { ResourceScope } from '../../stage/resources';
import type { BattleSetup } from '../../core';
import type { Cutin } from '../cutin/cutin';
import { loadCutin } from '../cutin';
import { heroes } from '../facts';
import type { BattleSession } from '../session';

/** 特寫播放時，規則時間停住的理由。 */
const reason = 'cutin';
/** 剛開演多久以內不收跳過，毫秒。連點主動技的後幾下才不會把特寫點掉。 */
const deafTime = 300;

/** 大招特寫：只演玩家正在操作的那一位。播放時規則時間停住，演完、跳過或沒有圖，戰況都一樣。 */
export class Special {
  private readonly people = new Map<number, Cutin | null>();
  private on: Cutin | null = null;
  private past = 0;
  private shown = false;

  constructor(private readonly stage: Stage, private readonly scope: ResourceScope, private readonly layer: Group, private readonly setup: BattleSetup, private readonly session: BattleSession, private readonly costumes: readonly string[]) {}

  /** 正在演，戰場被蓋住。 */
  get playing() { return this.on !== null; }
  /** 這一席的特寫隨時可以演。 */
  ready(seat: number) { return this.people.get(seat)?.ready ?? false; }

  /** 載好、送進顯示卡。沒有圖的角色和載入失敗都當作沒有特寫。 */
  async prepare(seat: number) {
    if (this.people.has(seat)) return;
    this.people.set(seat, null);
    const { hero, weapon } = this.setup.seats[seat]!;
    try {
      const cutin = await loadCutin(this.scope, hero, { sword: weapon ?? 'basic', costume: this.costumes[seat]!, calm: this.stage.calm, title: heroes[hero].active });
      if (!cutin) return;
      this.layer.add(cutin.root); this.people.set(seat, cutin);
      await this.stage.prime((renderer, scene, camera) => cutin.prime(renderer, scene, camera));
    } catch { this.people.delete(seat); }
  }

  /** 還沒準備好就不演，不讓玩家等。 */
  play(seat: number, title: string) {
    if (!this.ready(seat)) return;
    this.on = this.people.get(seat)!; this.past = 0; this.shown = false;
    this.session.hold(reason);
    void this.on.play({ title });
  }

  /** ms 已經乘過倍速。 */
  advance(ms: number) {
    if (!this.on) return;
    // 第一格的間隔包含出招前的時間。防連點從特寫真的上畫面那格開始算。
    if (this.shown) this.past += ms;
    this.shown = true;
    this.on.advance(ms);
    if (!this.on.playing) this.stop();
  }

  skip() { if (this.past >= deafTime) this.stop(); }
  stop() {
    this.on?.skip(); this.on = null;
    this.session.resume(reason);
  }
}
