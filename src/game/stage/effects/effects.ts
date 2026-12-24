import type { Group } from 'three';
import type { Stage } from '../stage';
import { type RibbonLook, Ribbons } from './ribbons';
import { type Sprite, Sprites } from './sprites';
import { Veil } from './veil';

export type { Ribbon, RibbonLook, Spot } from './ribbons';
export type { Sprite } from './sprites';

/**
 * 戰鬥特效。全部的東西一開始就配置好、重複使用：角色後面一批、前面一批，再加劍光和定格，一共四次繪圖。
 * 時間由外面推進，和動作用同一個時鐘，倍速和暫停時不會和動作錯開。
 */
export class Effects {
  private readonly back = new Sprites(160, 1.8);
  private readonly front = new Sprites(640, 4);
  private readonly ribbons = new Ribbons(20, 3);
  private readonly veil = new Veil(1.6);
  private readonly parts = [this.back, this.front, this.ribbons, this.veil];
  private time = 0;

  constructor(private readonly stage: Stage, layer: Group) {
    for (const { mesh } of this.parts) {
      layer.add(mesh);
      // 還蓋著載入畫面時先空畫一次，把著色器送進顯示卡，第一刀才不會頓。
      mesh.onAfterRender = () => { mesh.userData.warm = true; };
    }
    this.advance(0);
  }
  get now() { return this.time; }
  advance(ms: number) {
    this.time += ms;
    for (const part of [this.back, this.front, this.ribbons]) part.at(this.time);
    this.veil.at(this.time, this.stage.camera.aspect);
  }
  add(sprite: Sprite) { this.front.add(this.time, sprite); }
  /** 放在角色後面，例如腳邊的沙塵。 */
  under(sprite: Sprite) { this.back.add(this.time, sprite); }
  ribbon(look: RibbonLook, z: number) { return this.ribbons.start(look, z); }
  /** 背景壓暗定格一下。簡化演出時不做。 */
  hush(power: number, life: number, at: readonly [number, number], tint: string, lines = power) { if (!this.stage.calm) this.veil.drop(this.time, power, life, at, tint, lines); }
  clear() { for (const part of this.parts) part.clear(); }
}
