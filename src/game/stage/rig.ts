import { type PerspectiveCamera, Vector3 } from 'three';
import type { Point, Room, Shot } from './types';

/** 推近：朝世界座標的一點靠過去再回來。那一點在畫面上的位置不動，只會變大。 */
export interface Push {
  readonly to: Point;
  /** 靠近多少，0～1 是到那一點的距離比例。超過場景允許的範圍會自動收住。 */
  readonly by?: number;
  /** 靠過去、停住、回來各幾秒。`hold` 給 Infinity 就停到下一個指令。 */
  readonly seconds?: number; readonly hold?: number; readonly back?: number;
}

const settle = (t: number) => 1 - (1 - t) ** 3;
const roomy: Room = { side: 1.4, up: .5, down: .5, near: 3.5 };

/**
 * 疊在鏡位上的小動作：推近、震動、停頓、呼吸。鏡位本身不變，
 * 所以隨時可以打斷，最後一定回到原位。
 */
export class Rig {
  /** 簡化演出：不震動，也沒有呼吸般的晃動。推近和停頓保留。 */
  calm = false;
  private readonly offset = new Vector3();
  private readonly from = new Vector3();
  private readonly goal = new Vector3();
  private readonly base = new Vector3();
  private leg = { at: 1, seconds: 0 };
  private hold = 0;
  private back = .6;
  private tremor = { power: 0, left: 0, seconds: 1 };
  private frozen = 0;
  private time = 0;
  private roll = 0;
  private readonly sway = new Vector3();
  private readonly jolt = new Vector3();

  /** 現在離鏡位多遠（公尺），0 就是在原位。不含呼吸。 */
  get drift() { return this.offset.length() + this.jolt.length(); }

  push(shot: Shot, { to, by = .16, seconds = .22, hold = .12, back = .55 }: Push, room: Room = roomy) {
    this.base.set(...shot.at);
    this.goal.set(...to).sub(this.base).multiplyScalar(Math.max(0, Math.min(1, by)));
    // 先縮到範圍內再出發，方向不變，被推近的那一點才不會跑掉。
    const over = Math.max(1, Math.abs(this.goal.x) / room.side, this.goal.y / room.up, -this.goal.y / room.down, Math.abs(this.goal.z) / room.near);
    this.goal.divideScalar(over);
    this.start(seconds);
    this.hold = hold; this.back = back;
  }

  /** 從現在的位置回到鏡位。 */
  home(seconds = .5) { this.goal.set(0, 0, 0); this.hold = 0; this.start(seconds); }

  /** 震動。power 1 大約是畫面高度的 2%。重疊時留較強的那個，不會越加越晃。 */
  shake(power: number, seconds = .35) {
    if (this.calm) return;
    const { tremor } = this, now = tremor.power * tremor.left / tremor.seconds, strong = Math.max(0, Math.min(1.5, power));
    if (strong >= now) this.tremor = { power: strong, left: seconds, seconds: Math.max(.01, seconds) };
  }

  /** 停頓：場景時間停住，震動照常。重疊時取較長的。 */
  freeze(seconds: number) { this.frozen = Math.max(this.frozen, Math.min(.5, seconds)); }

  /** 全部歸零，換場景時用。 */
  reset() {
    this.offset.set(0, 0, 0); this.goal.set(0, 0, 0); this.jolt.set(0, 0, 0); this.sway.set(0, 0, 0);
    this.leg = { at: 1, seconds: 0 }; this.hold = 0; this.tremor.left = 0; this.frozen = 0; this.roll = 0;
  }

  /** 走一格，回傳場景該走的秒數（停頓時是 0）。sway 是場景要的呼吸幅度，公尺。 */
  step(delta: number, sway = 0): number {
    this.time += delta;
    const { leg, tremor } = this, still = Math.min(this.frozen, delta), moving = delta - still;
    this.frozen -= still;
    if (leg.at < 1) {
      leg.at = leg.seconds > 0 ? Math.min(1, leg.at + moving / leg.seconds) : 1;
      this.offset.lerpVectors(this.from, this.goal, settle(leg.at));
    } else if (this.goal.lengthSq() && (this.hold -= moving) <= 0) this.home(this.back);
    tremor.left = Math.max(0, tremor.left - delta);
    const strength = this.calm || !tremor.left ? 0 : tremor.power * (tremor.left / tremor.seconds) ** 1.6 * .17, t = this.time;
    this.jolt.set(strength * Math.sin(t * 71), strength * (.8 * Math.sin(t * 83 + 1.3) + .3 * Math.sin(t * 47)), 0);
    this.roll = strength * .05 * Math.sin(t * 59 + .6);
    const breath = this.calm ? 0 : sway;
    this.sway.set(breath * Math.sin(t * .31), breath * .35 * Math.sin(t * .43 + 1), breath * .8 * Math.sin(t * .23 + 2));
    return moving;
  }

  /** 把目前的位移加到已經擺在鏡位上的鏡頭。 */
  apply(camera: PerspectiveCamera) {
    camera.position.add(this.offset).add(this.sway).add(this.jolt);
    if (this.roll) camera.rotateZ(this.roll);
  }

  private start(seconds: number) {
    this.from.copy(this.offset);
    this.leg = { at: 0, seconds };
  }
}
