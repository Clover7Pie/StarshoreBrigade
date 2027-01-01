// 結局之後，夜月身邊多了一隻狼。只是擺設：不能點，載不到或畫質開低就不出現，不影響港口。
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import type { ScreenContext } from '../shell/types';
import type { Spot } from './people';

/** 整張圖多高（公尺）、腳底在圖的多高。趴著的身體大約是圖的一半高。 */
const height = 2.5, foot = .1;
/** 趴在人的右後方，離人多遠。主將站得近，要再退一點才不會擋到下面的按鈕。 */
const beside = (spot: Spot) => spot.z > -2 ? [spot.x + 2.15, spot.z - 2.4] as const : [spot.x + 1.75, spot.z - .9] as const;

export interface Wolf { /** 跟著夜月一起淡入淡出。 */ show(seen: number, ms: number): void; leave(): void }

export async function bringWolf({ stage, scope }: Pick<ScreenContext, 'stage' | 'scope'>, spot: Spot, alive: () => boolean): Promise<Wolf | null> {
  if (stage.level === 'low') return null;
  const map = await scope.texture('bosses/eclipse-calm');
  if (!alive()) return null;
  const { width: w, height: h } = map.image as { width: number; height: number }, wide = height * w / h;
  const geometry = new PlaneGeometry(wide, height).translate(0, height * (.5 - foot), 0), material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const body = new Group().add(new Mesh(geometry, material)), [x, z] = beside(spot);
  const standee = stage.stand({ art: body, height: height * 1.04, width: wide * 1.02, foot }).place(x, z).fade(0);
  let time = 0;
  return {
    show(seen, ms) {
      standee.fade(seen);
      standee.root.visible = seen > 0 && stage.level !== 'low';
      // 睡著一樣慢慢呼吸。
      if (!stage.calm) body.scale.y = 1 + Math.sin((time += ms) / 900) * .012;
    },
    leave() { stage.dismiss(standee); geometry.dispose(); material.dispose(); },
  };
}
