// 還沒有會動小人的角色（雪乃、夜月）暫代用：一張定稿圖加上能轉的握劍手臂，跟著共用骨架的姿勢壓低、前傾、揮劍。
// 對外的用法和 `Puppet` 相同，動作和命中的時刻也是同一份資料。小人做好後 `loadBody` 會自動改用小人，這個檔案就能刪掉。
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture } from 'three';
import { outfitFor } from '../../port/people';
import { Player, type PlayOptions } from '../../puppet/player';
import { loadPuppet, loadSword, outfitsOf } from '../../puppet/load';
import { type Dressed, type Puppet, roomFor } from '../../puppet/puppet';
import { type Posture, Skeleton, smooth, type Spot } from '../../puppet/skeleton';
import type { Point, SwordArt } from '../../puppet/types';
import type { ResourceScope } from '../../stage/resources';

/** 場上的一個人要會的事，小人和暫代的平面角色都做得到。 */
export type Body = Pick<Puppet, 'root' | 'standing' | 'play' | 'follow' | 'edge' | 'draw' | 'dispose'> & { readonly player: Pick<Player, 'advance' | 'action' | 'length' | 'now' | 'swinging'> };

/** 圖的配置，和 art/effects/make-flat-actors.mjs 相同：左邊是身體，右邊是手臂。 */
const whole = { width: 1172 + 28 + 340, height: 1342 + 28, pad: 14 }, limb = { from: [270, 390], size: [340, 400], x: 1200 } as const;
/** 肩關節與拳頭的位置，共用骨架的像素。 */
const joints: Readonly<Record<string, { readonly shoulder: Point; readonly fist: Point }>> = {
  yukino: { shoulder: [512, 440], fist: [336, 706] }, yozuki: { shoulder: [548, 444], fist: [338, 706] },
};
const grip = { at: [51.218, 1.006], turn: -53.4 } as const;
const columns = 8, rows = 20;

/** 有小人（畫了衣服）就用小人，穿 costume 那一套；沒有就用平面圖。 */
export async function loadBody(scope: ResourceScope, who: string, sword: string, costume: string): Promise<Body> {
  const known = outfitsOf(who);
  if (known.length) return loadPuppet(scope, who, { sword, outfit: outfitFor(costume, known) });
  const [map, blade] = await Promise.all([scope.texture('characters/' + who), loadSword(scope, sword)]);
  return scope.own(new Flat(who, map, blade));
}

/** 一整張圖，沒有會飄的衣物，不用每格算。 */
function bare() { const skeleton = new Skeleton(grip); (skeleton.chains as Map<string, unknown>).clear(); return skeleton; }

export class Flat implements Body {
  readonly root = new Group();
  readonly player: Player;
  private readonly skeleton = bare();
  private readonly body: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly arm: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly blade: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly rest: Float32Array;
  private readonly at: { readonly shoulder: Point; readonly fist: Point };
  private scale = 1;

  constructor(who: string, map: Texture, private readonly sword: Dressed<SwordArt>) {
    this.at = joints[who]!;
    this.player = new Player(this.skeleton);
    const { pad } = whole, places: number[] = [], uv: number[] = [], index: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const x = -pad + 1200 * i / columns, y = -pad + 1370 * j / rows, a = j * (columns + 1) + i;
      places.push(x, y, 0); uv.push((x + pad) / whole.width, 1 - (y + pad) / whole.height);
      if (i < columns && j < rows) index.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
    }
    this.rest = new Float32Array(places);
    this.body = this.sheet(map, places.slice(), uv, index);
    const [w, h] = limb.size, [u0, u1, v1] = [limb.x / whole.width, 1, 1 - h / whole.height];
    this.arm = this.sheet(map, new Array(12).fill(0), [u0, 1, u1, 1, u0, v1, u1, v1], [0, 2, 1, 1, 2, 3]);
    this.arm.userData.box = [limb.from[0], limb.from[1], w, h];
    this.blade = this.sheet(sword.map, new Array(12).fill(0), [0, 1, 1, 1, 0, 0, 1, 0], [0, 2, 1, 1, 2, 3], sword.art.glow);
    this.draw();
  }

  standing(height: number) {
    this.scale = height / this.skeleton.rig.tall;
    this.root.scale.set(this.scale, -this.scale, this.scale);
    return { art: this.root, height: roomFor.height * height, width: roomFor.width * height, foot: roomFor.foot };
  }
  play(id: string, { move = 0, ...rest }: PlayOptions = {}) { this.player.play(id, { ...rest, move: move / this.scale }); }
  follow() {}

  edge(ago = 0) {
    const { middle, ground } = this.skeleton.rig, posture = this.player.posture(ago), { fist } = this.reach(posture), { art } = this.sword, c = Math.cos(posture.pose.sw * Math.PI / 180) * posture.pose.sl, s = Math.sin(posture.pose.sw * Math.PI / 180) * posture.pose.sl;
    const spot = (l: number, v = 0): Spot => [(fist[0] + c * l - s * v - middle - this.player.travel) * this.scale, (ground - fist[1] - s * l - c * v) * this.scale];
    return { from: spot(art.edge), tip: spot(...art.tip) };
  }

  draw() {
    const { middle, ground } = this.skeleton.rig, posture = this.player.posture(), { bend, shoulder, turn } = this.reach(posture), spots = this.body.geometry.attributes.position as BufferAttribute;
    this.root.position.set(-(middle + posture.root) * this.scale, ground * this.scale, 0);
    for (let i = 0; i < spots.count; i++) { const [x, y] = bend(this.rest[i * 3]!, this.rest[i * 3 + 1]!); spots.setXY(i, x, y); }
    spots.needsUpdate = true;
    const [x, y, w, h] = this.arm.userData.box as readonly number[], c = Math.cos(turn), s = Math.sin(turn), { at } = this;
    corners(this.arm, x!, y!, w!, h!, (px, py) => { const dx = px - at.shoulder[0], dy = py - at.shoulder[1]; return [shoulder[0] + c * dx - s * dy, shoulder[1] + s * dx + c * dy]; });
    const { fist } = this.reach(posture), { pose } = posture, d = pose.sw * Math.PI / 180, cs = Math.cos(d), sn = Math.sin(d), [bx, by, bw, bh] = this.sword.art.box;
    corners(this.blade, bx, by, bw, bh, (l, v) => [fist[0] + cs * l * pose.sl - sn * v, fist[1] + sn * l * pose.sl + cs * v]);
    this.blade.material.uniforms.emit!.value = pose.emit;
    const back = pose.behind || pose.tuck > .5;
    this.blade.renderOrder = back ? -2 : 1; this.arm.renderOrder = back ? -1 : 2;
    this.root.userData.soles = [{ x: -.2 * this.scale * 1316 / 2.4, lift: 0 }, { x: .16 * this.scale * 1316 / 2.4, lift: 0 }];
  }
  dispose() { for (const mesh of [this.body, this.arm, this.blade]) { mesh.geometry.dispose(); mesh.material.dispose(); } this.root.removeFromParent(); }

  /** 圖上的一點現在在哪裡、握劍的手伸到哪裡。腳釘在地上，腿跟著骨盆壓低，上半身再往前後彎。 */
  private reach(posture: Posture) {
    const { rig } = this.skeleton, { hip, waist } = rig.joint, { pose } = posture, dx = posture.hip[0] - hip[0] - posture.root, dy = posture.hip[1] - hip[1], lean = posture.chest * Math.PI / 180;
    const bend = (x: number, y: number): Spot => {
      // 腿越靠近腳越不動；蹲得很低時（單膝跪地）褲管會跟著壓短。
      const up = 1 - smooth(hip[1], rig.ground - 40, y), k = Math.min(1, up * 1.15), a = lean * smooth(hip[1] + 60, waist[1] - 90, y), c = Math.cos(a), s = Math.sin(a), ox = x - hip[0], oy = (y - hip[1]) * (y < hip[1] ? pose.st : 1);
      return y < hip[1] + 60 ? [hip[0] + dx + c * ox - s * oy + posture.root, hip[1] + dy + s * ox + c * oy] : [x + dx * k + posture.root, y + dy * k];
    };
    const shoulder = bend(...this.at.shoulder), aim = posture.grip, reach = Math.atan2(aim[1] - shoulder[1], aim[0] - shoulder[0]), at = Math.atan2(this.at.fist[1] - this.at.shoulder[1], this.at.fist[0] - this.at.shoulder[0]);
    const turn = reach - at, long = Math.hypot(this.at.fist[0] - this.at.shoulder[0], this.at.fist[1] - this.at.shoulder[1]);
    return { bend, shoulder, turn, fist: [shoulder[0] + Math.cos(reach) * long, shoulder[1] + Math.sin(reach) * long] as Spot };
  }

  private sheet(map: Texture, places: number[], uv: number[], index: number[], glow = '#000000') {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(places), 3).setUsage(DynamicDrawUsage)).setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)).setIndex(index);
    const mesh = new Mesh(geometry, new ShaderMaterial({ uniforms: { map: { value: map }, glow: { value: new Color(glow) }, emit: { value: 0 } }, vertexShader, fragmentShader, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    mesh.frustumCulled = false;
    this.root.add(mesh);
    return mesh;
  }
}

function corners({ geometry }: Mesh<BufferGeometry, ShaderMaterial>, x: number, y: number, w: number, h: number, put: (x: number, y: number) => Spot) {
  const spots = geometry.attributes.position as BufferAttribute;
  [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([px, py], i) => { spots.setXY(i, ...put(px!, py!)); });
  spots.needsUpdate = true;
}

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const fragmentShader = `
  uniform sampler2D map; uniform vec3 glow; uniform float emit; varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv, -.7); if (t.a < .002) discard;
    vec3 c = t.rgb;
    if (emit > 0.) c += glow * emit * .22 * (1. - smoothstep(.12, .5, distance(sqrt(c), sqrt(glow))));
    gl_FragColor = vec4(c * t.a, t.a);
  }`;
