import { BufferAttribute, BufferGeometry, Color, DoubleSide, type Mesh, Mesh as Shape, type PerspectiveCamera, Scene, ShaderMaterial } from 'three';
import type { StageSetDef } from '../../types';
import { castShade, ground } from './ground';
import { pennant, quay, ship, surroundings } from './props';
import { sea } from './sea';
import { sky } from './sky';

// 臨時的星岸港：標題和空港口共用。露台在後（z 大）、廣場在中、海在前（z 小），公尺為單位。
// 換上正式背景時：天空換 `title/sky` 那份素材；建築和岸上物件換 `props.ts` 的 quay()；鏡位維持不動，標題就不用改。
const shore = -14, edge = 12.5, terrace = 3.2;

export default {
  assets: ['title/sky'],
  async load(scope) {
    const scene = new Scene(), backdrop = sky(await scope.texture('title/sky')), water = sea(shore), floor = ground(shore, edge, terrace);
    scope.own(floor.shade);
    const props = quay(shore), boat = ship(), far = surroundings(edge, terrace, shore);
    boat.position.set(12.4, -1.1, -21.5);
    boat.rotation.y = -.16;
    const flags: Mesh[] = [];
    const flag = (parent: typeof boat | Scene, color: string, at: readonly [number, number, number], long: number, tall: number) => {
      const mesh = pennant(color, long, tall);
      mesh.position.set(...at);
      parent.add(mesh);
      flags.push(mesh);
    };
    flag(boat, '#1fb8a5', [1.95, 9.3, 0], 1.9, .7);
    flag(boat, '#f0591c', [-2.35, 8.3, 0], 1.6, .55);
    for (const [x, z] of [[-5.3, -2.2], [5.3, -2.2], [-8.2, -9.6], [8.6, -9.6]] as const) flag(scene, x < 0 ? '#3f6fe0' : '#ffb21f', [x + .06, 2.62, z], 1, .5);
    const motes = petals();
    scene.add(backdrop, water, floor.group, props, boat, far, motes);
    return {
      scene,
      shots: {
        title: { at: [.28, 4.35, 17], look: [.28, 10.6, -83], fov: 36 },
        port: { at: [0, 2.85, 7.6], look: [0, -.2, -92], fov: 36 },
      },
      walks: {
        'title>port': { seconds: 3.6, step: .045, via: [
          { at: [-.62, 4.42, 14.9], look: [-1.5, 6.4, -85], fov: 37 },
          { at: [-.35, 4.35, 12.2], look: [0, -2, -87], fov: 38 },
          { at: [0, 3.45, 10], look: [0, -2.6, -90], fov: 37 },
        ] },
        'port>title': { seconds: 2.2, via: [
          { at: [0, 4.1, 11], look: [-.4, 1, -90], fov: 37 },
          { at: [-.5, 4.42, 14.2], look: [-.6, 7, -85], fov: 37 },
        ] },
      },
      enter: renderer => castShade(renderer, floor.shade, props),
      update(time: number, _delta: number, camera: PerspectiveCamera) {
        backdrop.position.copy(camera.position);
        for (const mesh of [backdrop, water, motes, ...flags]) (mesh.material as ShaderMaterial).uniforms.time!.value = time;
        floor.time.value = time;
        boat.position.y = -1.1 + .06 * Math.sin(time * .9);
        boat.rotation.z = .012 * Math.sin(time * .7);
      },
    };
  },
} satisfies StageSetDef;

/** 隨海風飄過的花瓣，只有幾十片，讓畫面前後有深度。 */
function petals(): Shape<BufferGeometry, ShaderMaterial> {
  const n = 46, at: number[] = [], seed: number[] = [], corner: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = [Math.random(), Math.random(), Math.random(), Math.random()];
    for (const [x, y] of [[0, -1], [.62, 0], [0, 1], [0, -1], [0, 1], [-.62, 0]]) { at.push(0, 0, 0); seed.push(...s); corner.push(x!, y!); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  geometry.setAttribute('corner', new BufferAttribute(new Float32Array(corner), 2));
  const mesh = new Shape(geometry, new ShaderMaterial({
    uniforms: { time: { value: 0 }, white: { value: new Color('#ffffff') }, rose: { value: new Color('#ffc4d6') } },
    vertexShader: `
      attribute vec4 seed; attribute vec2 corner; uniform float time; varying float vTone;
      void main() {
        // 以鏡頭為中心的一個盒子裡循環，走到哪都有
        vec3 box = vec3(14., 6., 16.), p = seed.xyz * box + vec3(time * (.55 + seed.w * .5), -time * (.16 + .2 * seed.y), time * .1);
        p.y += .25 * sin(time * 1.3 + seed.w * 30.);
        p = mod(p - cameraPosition, box) - box * .5 + cameraPosition; p.z -= 9.;
        float a = time * (1.2 + seed.w) + seed.x * 9.; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (corner * vec2(.35 + .65 * abs(sin(a * .8)), 1.));
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += q * (.028 + .03 * seed.z); vTone = seed.y;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform vec3 white, rose; varying float vTone; void main() { gl_FragColor = vec4(mix(rose, white, step(.4, vTone)), 1.);
      #include <colorspace_fragment>
    }`,
    side: DoubleSide,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
