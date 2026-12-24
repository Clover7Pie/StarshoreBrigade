import { Color, DoubleSide, Group, type Material, Mesh, NoBlending, type Object3D, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { sun } from '../../ink';
import { noise } from '../../noise';

const size = 30, centerZ = -3;

/** 石板地：每塊石頭大小和顏色略有不同，上面有物件的影子和慢慢飄過的雲影。 */
export function ground(shoreZ: number, edgeZ: number, terrace: number): { group: Group; shade: WebGLRenderTarget; time: { value: number } } {
  const shade = new WebGLRenderTarget(1024, 1024, { depthBuffer: false }), time = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: {
      time, shade: { value: shade.texture }, shore: { value: shoreZ },
      stone: { value: new Color('#f8dfba') }, warm: { value: new Color('#f3cfa4') }, pale: { value: new Color('#fdf0d6') },
      joint: { value: new Color('#c99a78') }, dusk: { value: new Color('#b8919c') },
    },
    vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float time, shore; uniform sampler2D shade; uniform vec3 stone, warm, pale, joint, dusk; varying vec3 vWorld; ${noise}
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
        float covered = vWorld.y < 1. && all(greaterThan(uv, vec2(0.))) && all(lessThan(uv, vec2(1.))) ? smoothstep(.25, .6, texture2D(shade, uv).r) : 0.;
        c = mix(c, c * dusk * 1.25, max(covered * .8, cloud * .42));
        c = mix(c, vec3(.86, .90, .97), .35 * smoothstep(25., 60., distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const group = new Group();
  for (const [from, to, y] of [[shoreZ, edgeZ, 0], [edgeZ, edgeZ + 20, terrace]] as const) {
    const plane = new Mesh(new PlaneGeometry(90, to - from), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, y, (from + to) / 2);
    group.add(plane);
  }
  return { group, shade, time };
}

/** 影子只畫一次：把物件沿著陽光壓到地面，從正上方拍成一張圖。 */
export function castShade(renderer: WebGLRenderer, target: WebGLRenderTarget, casters: Object3D) {
  const material = new ShaderMaterial({
    uniforms: { sun: { value: sun } }, side: DoubleSide, blending: NoBlending, depthTest: false,
    vertexShader: `uniform vec3 sun; void main() {
      vec4 w = modelMatrix * vec4(position, 1.); vec2 p = w.xz - sun.xz / sun.y * w.y;
      gl_Position = vec4(p.x / ${(size / 2).toFixed(1)}, (p.y - ${centerZ.toFixed(1)}) / ${(size / 2).toFixed(1)}, 0., w.y < -.05 ? -1. : 1.); }`,
    fragmentShader: `void main() { gl_FragColor = vec4(1.); }`,
  });
  const scene = new Scene(), parent = casters.parent, originals = new Map<Mesh, Material | Material[]>();
  casters.traverse(node => { if (node instanceof Mesh) { originals.set(node, node.material); node.material = material; } });
  scene.add(casters);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, new OrthographicCamera());
  renderer.setRenderTarget(null);
  for (const [mesh, original] of originals) mesh.material = original;
  if (parent) parent.add(casters); else casters.removeFromParent();
  material.dispose();
}
