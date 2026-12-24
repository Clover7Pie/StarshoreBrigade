import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, MirroredRepeatWrapping, type PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, type Texture, Vector2 } from 'three';
import { Air } from '../../air';
import type { StageSetDef } from '../../types';
import { type Piece, pieces } from './atlas';
import { anvil } from './layout';

// 工坊室內：後牆和地板是一張手繪圖，鐵砧、木桶等小物件立在它前面，爐火的晃動和火星由程式畫。
// 做法寫在 art/scenes/forge/README.md。

/** 鏡頭平視，高 1.14、退後 8.2 公尺。背景圖的牆腳落在畫面高度 0.68 的地方。 */
const eye = 1.14, back = -4, far = 8.2 - back, view = 2 * far * Math.tan(15 * Math.PI / 180);
const picture = { high: view / .84, ratio: 1.5, floor: .737, fire: [.293, .42] as const };
const wide = picture.high * picture.ratio, top = eye + (.5 - .68) * view + picture.floor * picture.high;

/** 打底的牆。超出圖的左右兩側鏡射接上，很寬的手機也不露邊。 */
function room(map: Texture, look: Record<string, { value: unknown }>) {
  map.wrapS = MirroredRepeatWrapping;
  const span = 2.1, geometry = new PlaneGeometry(wide * span, picture.high).translate(0, top - picture.high / 2, back);
  const uv = geometry.attributes.uv as BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) - .5) * span + .5);
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...look, map: { value: map }, fire: { value: new Vector2(...picture.fire) }, ratio: { value: picture.ratio } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec2 fire; uniform float time, ratio, warm; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(map, vUv).rgb;
        float flick = .55 * sin(time * 7.3) + .3 * sin(time * 17.1 + 1.) + .15 * sin(time * 31.7 + 2.);
        float near = smoothstep(.5, 0., length((vUv - fire) * vec2(ratio, 1.))), core = smoothstep(.17, 0., length((vUv - fire) * vec2(ratio * .8, 1.3)));
        c *= 1. + near * (.06 * flick + warm * .22) + core * (.14 * flick + warm * .3);
        // 上下和右邊壓暗一點，人、劍和面板才跳得出來。
        c *= 1. - .24 * smoothstep(.62, .95, vUv.y) - .14 * smoothstep(.2, 0., vUv.y);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -20;
  return mesh;
}

/** 圖集裡的一塊立在 (x, z)，寬 size 公尺，底部在 y。 */
function card(map: Texture, name: Piece, x: number, z: number, size: number, y = 0, tint = 1) {
  const { u, v, w, h, ratio } = pieces[name], geometry = new PlaneGeometry(size, size / ratio).translate(x, y + size / ratio / 2, z);
  const uv = geometry.attributes.uv as BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) * w, v + uv.getY(i) * h);
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { map: { value: map }, tint: { value: tint } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float tint; varying vec2 vUv; void main() { vec4 t = texture2D(map, vUv); if (t.a < .01) discard; gl_FragColor = vec4(t.rgb * tint, t.a);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.renderOrder = z < 0 ? -10 : 8;
  return mesh;
}
/** 物件腳下的軟影子。 */
function shade(x: number, z: number, wide: number) {
  const mesh = new Mesh(new PlaneGeometry(wide, wide * .32).rotateX(-Math.PI / 2).translate(x, .01, z), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vAt; void main() { gl_FragColor = vec4(.07, .02, .1, .5 * smoothstep(1., .35, length(vAt))); }',
  }));
  mesh.renderOrder = -15;
  return mesh;
}

/** 爐口往上飄的火星。 */
function embers(look: Record<string, { value: unknown }>) {
  const count = 36, at: number[] = [], seed: number[] = [], corner: number[] = [];
  for (let i = 0; i < count; i++) {
    const s = [i * .6180339 % 1, i * .7548776 % 1, i * .5698402 % 1];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { at.push(0, 0, 0); seed.push(...s); corner.push(x!, y!); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)).setAttribute('seed', new BufferAttribute(new Float32Array(seed), 3)).setAttribute('corner', new BufferAttribute(new Float32Array(corner), 2));
  const x = -wide / 2 + picture.fire[0] * wide, y = top - picture.high + picture.fire[1] * picture.high;
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: look, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec3 seed; attribute vec2 corner; uniform float time, warm; varying vec2 vAt; varying float vAge;
      void main() {
        float age = fract(time * (.22 + .25 * seed.x) + seed.y); vAge = age; vAt = corner;
        vec3 p = vec3(${x.toFixed(3)} + (seed.z - .5) * (1.2 + 1.6 * age) + .15 * sin(time * 3. + seed.x * 30.), ${(y - .35).toFixed(3)} + age * (1.4 + 1.8 * seed.x) * (1. + warm), ${(back + .25).toFixed(2)});
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += corner * (.018 + .022 * seed.y) * (1. - age * .6); gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `varying vec2 vAt; varying float vAge; void main() { float a = smoothstep(1., .4, abs(vAt.x) + abs(vAt.y)) * smoothstep(1., .4, vAge); gl_FragColor = vec4(mix(vec3(1., .72, .25), vec3(1., .2, .03), vAge), a);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -12;
  return mesh;
}

export default {
  assets: ['scenes/forge-room', 'scenes/forge-props'],
  async load(scope) {
    const [wall, props] = await Promise.all(this.assets.map(id => scope.texture(id)));
    const scene = new Scene(), air = new Air(), { uniforms } = air;
    scene.background = new Color('#2a1630');
    // 爐火在焰華右後方：人偏暖，右緣有一道橘光。
    uniforms.key.value.set('#ffe6cc'); uniforms.bounce.value.set('#ffb678'); uniforms.rim.value.set('#ff9a3c');
    uniforms.rimFrom.value.set(.85, .45); uniforms.rimPower.value = .85; uniforms.sun.value.set(.5, .7, .5).normalize();
    uniforms.shadeTint.value.set('#2b1240'); uniforms.shadow.value = .5; uniforms.fog.value = 0;
    const look = { time: uniforms.time, warm: { value: 0 } };

    scene.add(room(wall!, look), embers(look));
    const set = (name: Piece, x: number, z: number, size: number, y = 0, tint = 1) => scene.add(card(props!, name, x, z, size, y, tint));
    // 鐵砧的高度要對上打鐵的落點：砧面是圖高的 0.93。
    const anvilWide = anvil.top / .93 * pieces.anvil.ratio;
    scene.add(shade(anvil.x, anvil.z - .02, anvilWide * 1.15));
    set('anvil', anvil.x, anvil.z, anvilWide);
    scene.add(shade(-5.3, -1.6, 1.5), shade(.9, -2.7, 2.1));
    set('barrel', -5.3, -1.6, 1.35, 0, .9);
    set('trough', .9, -2.7, 1.7, 0, .84);
    set('bench', 3.6, -2.4, 2.3, 0, .8);
    set('ingots', -4.9, 1.1, 1.3, -.12, .72);
    set('lantern', -.55, -1.4, .5, 2.55);

    return {
      scene, air,
      shots: { forge: { at: [0, eye, 8.2], look: [0, eye, 0], fov: 30 } },
      // 打鐵時鏡頭往鐵砧靠，範圍要放得下。
      room: { side: 2.4, up: .2, down: .2, near: 2.6 },
      sway: .02,
      update(time: number, _: number, _camera: PerspectiveCamera) {
        uniforms.time.value = time;
        uniforms.rimPower.value = .8 + .1 * Math.sin(time * 7.3) + .06 * Math.sin(time * 17.1) + look.warm.value * .6;
      },
    };
  },
} satisfies StageSetDef;
