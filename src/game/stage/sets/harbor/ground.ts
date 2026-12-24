import { AdditiveBlending, Color, DoubleSide, Group, type Material, Mesh, NoBlending, type Object3D, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { sun } from '../../ink';
import { noise } from '../../noise';

const size = 40, centerZ = -6;

/** 石板地：每塊石頭大小和顏色略有不同，上面有物件的影子和慢慢飄過的雲影。 */
export function ground(shoreZ: number, edgeZ: number, terrace: number, look: ShaderMaterial['uniforms']): { group: Group; shade: WebGLRenderTarget } {
  const shadeMap = new WebGLRenderTarget(1024, 1024, { depthBuffer: false });
  const material = new ShaderMaterial({
    uniforms: {
      ...look, shadeMap: { value: shadeMap.texture }, shore: { value: shoreZ },
      stone: { value: new Color('#f8dfba') }, warm: { value: new Color('#f3cfa4') }, pale: { value: new Color('#fdf0d6') }, joint: { value: new Color('#c99a78') },
    },
    vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float time, shore, shadow, rain, lamps; uniform sampler2D shadeMap; uniform vec3 stone, warm, pale, joint, shade, land, haze, skyLow; varying vec3 vWorld; ${noise}
      void main() {
        vec2 p = vWorld.xz; float rim = step(p.y, shore + .55) * step(vWorld.y, 1.);
        vec2 wobble = .05 * vec2(noise(p * 1.7), noise(p * 1.7 + 40.));
        // 橫排的石板，每排寬度和錯位都不同；岸邊收邊石比較整齊
        vec2 grid = rim > .5 ? vec2(1.6, .55) : vec2(1.35 + .5 * hash(vec2(floor((p.y + wobble.y) / .92), 3.)), .92);
        vec2 q = (rim > .5 ? vec2(p.x, p.y - shore) : p + wobble) / grid; float row = floor(q.y); q.x += hash(vec2(row, 11.)) * 7.;
        vec2 id = vec2(floor(q.x), row), f = fract(q), gap = min(f, 1. - f) * grid, fw = fwidth(p) + .001;
        float tone = hash(id + 5.);
        vec3 c = mix(stone, tone > .5 ? pale : warm, abs(tone - .5) * 1.3);
        c = mix(c, pale, .5 * smoothstep(.55, .6, noise(p * 1.4 + tone * 20.)) * step(.45, tone));
        c = mix(c, vec3(1., .98, .9), rim * .35);
        // 石縫，遠處自然淡掉
        float seen = smoothstep(.55, .10, fw.y);
        c = mix(c, vec3(1., .97, .88), .55 * seen * smoothstep(.075 + fw.y, .045, gap.y) * step(f.y, .5));
        float line = max(smoothstep(.028 + fw.x, .012, gap.x), smoothstep(.028 + fw.y, .012, gap.y));
        c = mix(c, joint, line * mix(.22, .8, seen));
        float cloud = smoothstep(.50, .56, fbm(p * vec2(.085, .16) + vec2(time * .018, 3.)));
        vec2 uv = vec2(p.x, p.y - ${centerZ.toFixed(1)}) / ${size.toFixed(1)} + .5;
        vec4 fallen = vWorld.y < 1. && all(greaterThan(uv, vec2(0.))) && all(lessThan(uv, vec2(1.))) ? texture2D(shadeMap, uv) : vec4(0.);
        // 影子的邊緣放軟，燈柱這種細長的才不會像刮痕
        for (int i = 0; i < 4; i++) fallen.r += texture2D(shadeMap, uv + (vec2(mod(float(i), 2.), floor(float(i) * .5)) * 2. - 1.) * .0022).r;
        fallen.r *= .2;
        c = mix(c, c * shade * 1.25, max(smoothstep(.1, .95, fallen.r) * shadow, cloud * .5 * shadow));
        c = mix(c, c * shade * .8, fallen.g * .75);
        c *= land;
        // 下雨時石板積水，映出天色和漣漪
        if (rain > 0.) {
          float wet = smoothstep(.46, .60, fbm(p * vec2(.32, .6) + 9.));
          vec2 cell = p * 1.6, spot = floor(cell); float beat = fract(time * .9 + hash(spot)), ring = length(fract(cell) - .5 - .3 * (vec2(hash(spot + 3.), hash(spot + 8.)) - .5)) - beat * .34;
          c = mix(c, mix(c, vec3(dot(c, vec3(.33))) * vec3(.90, .97, 1.08), .7) * .8, rain);
          c = mix(c, skyLow * .85, rain * wet * .55);
          c += rain * wet * .22 * smoothstep(.05, .0, abs(ring)) * (1. - beat) * seen;
        }
        // 門口和路燈下的暖光
        c += c * vec3(1.05, .62, .22) * lamps * fallen.b * 1.5;
        c = mix(c, haze, .30 * smoothstep(25., 60., distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const group = new Group();
  for (const [from, to, y] of [[shoreZ, edgeZ, 0], [edgeZ, edgeZ + 20, terrace]] as const) {
    const plane = new Mesh(new PlaneGeometry(110, to - from), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, y, (from + to) / 2);
    group.add(plane);
  }
  return { group, shade: shadeMap };
}

/** 照在地上的東西：紅是沿著陽光倒下的影子、綠是貼著牆腳的暗處、藍是燈光。只在進場畫一次。 */
export interface Print { readonly x: number; readonly z: number; readonly wide: number; readonly deep: number; readonly kind: 'foot' | 'light' }

export function castShade(renderer: WebGLRenderer, target: WebGLRenderTarget, casters: Object3D, prints: readonly Print[]) {
  const flat = (cut: boolean, map: unknown = null) => new ShaderMaterial({
    uniforms: { sun: { value: sun }, map: { value: map } }, side: DoubleSide, blending: NoBlending, depthTest: false,
    vertexShader: `uniform vec3 sun; varying vec2 vUv; void main() {
      vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vec2 p = w.xz - sun.xz / sun.y * w.y;
      gl_Position = vec4(p.x / ${(size / 2).toFixed(1)}, (p.y - ${centerZ.toFixed(1)}) / ${(size / 2).toFixed(1)}, 0., w.y < -.05 ? -1. : 1.); }`,
    fragmentShader: cut ? `uniform sampler2D map; varying vec2 vUv; void main() { if (texture2D(map, vUv).a < .5) discard; gl_FragColor = vec4(1., 0., 0., 1.); }` : `void main() { gl_FragColor = vec4(1., 0., 0., 1.); }`,
  });
  const solid = flat(false), cuts: ShaderMaterial[] = [];
  const scene = new Scene(), home = casters.parent, originals = new Map<Mesh, Material | Material[]>();
  casters.traverse(node => {
    if (!(node instanceof Mesh)) return;
    originals.set(node, node.material);
    const map = node.userData.cutout as unknown;
    if (map) cuts.push(flat(true, map));
    node.material = map ? cuts.at(-1)! : solid;
  });
  scene.add(casters);
  const soft = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { spot: { value: [0, 0, 1, 1] }, tint: { value: new Color() } }, transparent: true, depthTest: false, blending: AdditiveBlending,
    vertexShader: `uniform vec4 spot; varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4((spot.x + position.x * spot.z) / ${(size / 2).toFixed(1)}, (spot.y + position.y * spot.w - ${centerZ.toFixed(1)}) / ${(size / 2).toFixed(1)}, 0., 1.); }`,
    fragmentShader: `uniform vec3 tint; varying vec2 vAt; void main() { vec2 q = vec2(max(0., abs(vAt.x) - .72) / .28, vAt.y); float a = tint.b > .5 ? 1. - length(vAt) : 1. - length(q); gl_FragColor = vec4(tint, smoothstep(0., 1., a)); }`,
  }));
  soft.frustumCulled = false;
  const camera = new OrthographicCamera(), dabs = new Scene().add(soft), clearing = renderer.autoClear;
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.autoClear = false;
  renderer.render(scene, camera);
  for (const { x, z, wide, deep, kind } of prints) {
    soft.material.uniforms.spot!.value = [x, z, wide / 2, deep];
    soft.material.uniforms.tint!.value.setRGB(0, kind === 'foot' ? 1 : 0, kind === 'light' ? 1 : 0);
    renderer.render(dabs, camera);
  }
  renderer.autoClear = clearing;
  renderer.setRenderTarget(null);
  for (const [mesh, original] of originals) mesh.material = original;
  if (home) home.add(casters); else casters.removeFromParent();
  for (const item of [solid, ...cuts, soft.material]) item.dispose();
  soft.geometry.dispose();
}
