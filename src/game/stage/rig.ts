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

/** 大場面的鏡頭：把場上的一點帶到畫面的指定位置。登場、換階、最後一擊用。 */
export interface Focus {
  readonly to: Point;
  /** 那一點要落在畫面哪裡，0～1，左上角是原點。 */
  readonly frame: readonly [x: number, y: number];
  /** 靠近多少，0～1 是到那一點的距離比例。 */
  readonly by?: number;
  /** 鏡頭歪多少，弧度。 */
  readonly lean?: number;
  /** 移過去、停住、回來各幾秒。`hold` 給 Infinity 就停到下一個指令。 */
  readonly seconds?: number; readonly hold?: number; readonly back?: number;
  /** 起步和停下都放慢。預設是一開始就衝過去。 */
  readonly soft?: boolean;
}

const settle = (t: number) => 1 - (1 - t) ** 3;
const glide = (t: number) => t * t * (3 - 2 * t);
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
  /** 鏡頭歪多少（弧度）、整個畫面往上挪多少（畫面高度的比例）：現在、起點、終點。 */
  private readonly tilt = { lean: [0, 0, 0], lens: [0, 0, 0] };
  private leg = { at: 1, seconds: 0, soft: false };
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
  /** 鏡頭還沒回到鏡位：有推近、挪動或歪著。震動和呼吸不算。 */
  get away() { return this.offset.length() + Math.abs(this.tilt.lens[0]!) + Math.abs(this.tilt.lean[0]!) > 1e-4; }
  /** 整個畫面往上挪多少。舞台對齊腳底線時加進去。 */
  get lens() { return this.tilt.lens[0]!; }

  push(shot: Shot, { to, by = .16, seconds = .22, hold = .12, back = .55 }: Push, room: Room = roomy) {
    this.base.set(...shot.at);
    this.goal.set(...to).sub(this.base).multiplyScalar(Math.max(0, Math.min(1, by)));
    // 先縮到範圍內再出發，方向不變，被推近的那一點才不會跑掉。
    const over = Math.max(1, Math.abs(this.goal.x) / room.side, this.goal.y / room.up, -this.goal.y / room.down, Math.abs(this.goal.z) / room.near);
    this.goal.divideScalar(over);
    this.aim(0, 0);
    this.start(seconds);
    this.hold = hold; this.back = back;
  }

  /** 移到離鏡位 x、y、z 公尺的地方。位置由舞台算好，不受推近的範圍限制。 */
  glide(x: number, y: number, z: number, lens: number, { lean = 0, seconds = .3, hold = Infinity, back = .5, soft = false }: Omit<Focus, 'to' | 'frame'>) {
    this.goal.set(x, y, z); this.aim(lean, lens);
    this.start(seconds, soft);
    this.hold = hold; this.back = back;
  }

  /** 從現在的位置回到鏡位。 */
  home(seconds = .5, soft = false) { this.goal.set(0, 0, 0); this.aim(0, 0); this.hold = 0; this.start(seconds, soft); }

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
    this.leg = { at: 1, seconds: 0, soft: false }; for (const line of Object.values(this.tilt)) line.fill(0); this.hold = 0; this.tremor.left = 0; this.frozen = 0; this.roll = 0;
  }

  /** 走一格，回傳場景該走的秒數（停頓時是 0）。sway 是場景要的呼吸幅度，公尺。 */
  step(delta: number, sway = 0): number {
    this.time += delta;
    const { leg, tremor } = this, still = Math.min(this.frozen, delta), moving = delta - still;
    this.frozen -= still;
    if (leg.at < 1) {
      leg.at = leg.seconds > 0 ? Math.min(1, leg.at + moving / leg.seconds) : 1;
      const k = (leg.soft ? glide : settle)(leg.at);
      this.offset.lerpVectors(this.from, this.goal, k);
      for (const line of Object.values(this.tilt)) line[0] = line[1]! + (line[2]! - line[1]!) * k;
    } else if ((this.goal.lengthSq() || this.tilt.lens[2] || this.tilt.lean[2]) && (this.hold -= moving) <= 0) this.home(this.back);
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
    const roll = this.roll + this.tilt.lean[0]!;
    if (roll) camera.rotateZ(roll);
  }

  private aim(lean: number, lens: number) { this.tilt.lean[2] = lean; this.tilt.lens[2] = lens; }
  private start(seconds: number, soft = false) {
    this.from.copy(this.offset);
    for (const line of Object.values(this.tilt)) line[1] = line[0]!;
    this.leg = { at: 0, seconds, soft };
  }
}
