import { DoubleSide, Mesh, MirroredRepeatWrapping, PlaneGeometry, ShaderMaterial, type Texture, Vector2 } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';
import { toned } from './moods';

/** 日蝕在正前方的方向：往右偏多少、往上多少（都是正切）。樹和霧的缺口照這個位置擺。 */
export const sunAt = new Vector2(-.012, .062);
/** 林間空地那張圖怎麼對到鏡頭：每單位正切是圖高的幾倍、空地邊緣在圖的多高（從下往上 0～1）、正中央在圖的多寬。鏡位的眼睛高 1.7 公尺。 */
const scale = 1 / (.00087 * 941), brink = 1 - 535 / 941, middle = 832 / 1672, aspect = 1672 / 941, eye = 1.7, camera = 14;
/** 空地到哪裡為止（z）：後面就是樹叢。 */
export const edgeZ = -9.4;
const edge = eye / (camera - edgeZ);

const placed = `
  uniform sampler2D clearing; uniform vec2 sunAt;
  vec2 placed(vec2 way) { return vec2(${middle.toFixed(4)} + way.x * ${(scale / aspect).toFixed(4)}, ${brink.toFixed(4)} + (way.y + ${edge.toFixed(4)}) * ${scale.toFixed(4)}); }`;

/** 遠處的巨樹：一大片跟著鏡頭走的背景。日蝕和林間的亮光也畫在這裡。 */
export function woods(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const map = look.clearing!.value as Texture;
  map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const far = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${far.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${far.toFixed(1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${placed} ${toned} uniform sampler2D brush; uniform vec3 gate, haze; uniform float open, eclipse, flash, flow, time; varying vec2 vWay;
      void main() {
        // 空地邊緣以下用樹叢那一列補滿，鏡頭移動時看不到地面的尾端
        vec2 at = placed(vec2(vWay.x, max(vWay.y, -${edge.toFixed(4)} + .012)));
        vec3 raw = texture2D(clearing, at).rgb, c = toned(raw);
        // 亮霧慢慢流動，樹幹之間忽明忽暗
        vec2 off = vWay - sunAt; float pale = smoothstep(.50, .90, dot(sqrt(raw), vec3(.3, .59, .11)));
        float drift = texture2D(brush, vec2(vWay.x * .9 + flow * .006, vWay.y * 1.6)).r, near = exp(-dot(off * vec2(3.2, 4.4), off * vec2(3.2, 4.4)));
        c = mix(c, gate, clamp(open * near * (.7 + .9 * drift) + open * .35 * pale * smoothstep(.45, .7, drift), 0., 1.));
        // 樹根上的青苔
        float glow = mossy(raw) * smoothstep(.20, .0, vWay.y) * moss; c = mix(c, lume, glow * (.34 + .10 * sin(time * 1.1 + vWay.x * 30.)));
        c = mix(c, haze, .10);
        // 日蝕：黑色的圓盤，外面一圈光暈照亮霧
        vec2 p = off / .037; float r = length(p), w = fwidth(r) * 1.2, seen = smoothstep(0., .10, eclipse);
        if (eclipse > 0.) {
          float shift = 2.15 * (1. - eclipse), bite = length(p - vec2(.74, .67) * shift), total = smoothstep(.72, 1., eclipse), disc = smoothstep(1. + w, 1. - w, r), moon = smoothstep(1.03 - w, 1.03 + w, bite);
          float angle = atan(p.y, p.x), ray = textureLod(brush, vec2(angle * .1592 * 3., .37 + time * .006), 1.).r * .6 + textureLod(brush, vec2(angle * .1592 * 8., .81 - time * .009), 1.).r * .4;
          vec3 white = vec3(1., .97, .88), halo = mix(vec3(1., .86, .56) * .5, white, total) * exp(-max(r - 1., 0.) * mix(2., 1.4 + 2.2 * (1. - ray), total));
          c += seen * halo * (1. - .3 * smoothstep(.3, .1, c.g)) + seen * vec3(.30, .62, .70) * .22 * total * exp(-max(r - 1., 0.) * .30);
          c = mix(c, mix(white, vec3(1., .86, .56), .3) * 1.06, disc * moon * seen);
          c = mix(c, mix(c, vec3(.040, .036, .115), mix(.45, 1., total)), disc * (1. - moon) * seen);
          c += total * seen * white * (smoothstep(.10, .0, abs(r - 1.03)) * .8 + exp(-dot(p - vec2(-.70, .74), p - vec2(-.70, .74)) * 14.) * (1. + .15 * sin(time * 2.1)) * smoothstep(.93, 1.02, r));
        }
        gl_FragColor = vec4(c * (1. + flash * .25), 1.);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/** 空地：把畫好的地面照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。光斑、影子、會發光的青苔另外加上去。 */
export function ground(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${placed} ${toned} ${airy} uniform sampler2D brush, prints; uniform vec3 sunTint, shadeTint, rim; uniform float beam, shadow, time, flow, eclipse, flash; varying vec3 vAt; varying float vFar;
      float cut(float v, float at) { float w = fwidth(v) * .8 + .012; return smoothstep(at - w, at + w, v); }
      void main() {
        // 定稿的鏡位看過去是圖上的哪裡；太靠近鏡頭的地方圖上沒有，停在最下緣
        float away = max(${camera.toFixed(1)} - vAt.z, 4.4); vec2 way = vec2(vAt.x, -${eye.toFixed(1)}) / away, at = placed(way);
        vec3 raw = texture2D(clearing, vec2(at.x, min(at.y, ${(brink - .006).toFixed(4)}))).rgb, c = toned(raw);
        vec2 p = vAt.xz; vec4 near = texture2D(brush, p * vec2(.062, .085)), mark = texture2D(prints, clamp(vec2(p.x + 40., p.y + 20.) / vec2(80., 32.), 0., 1.));
        // 樹下的影子，加上慢慢移動的葉影
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.25 + shadow));
        float canopy = texture2D(brush, p * vec2(.018, .030) + vec2(flow * .0012, .4)).r; c = mix(c, c * mix(shadeTint, vec3(1.), .66), cut(canopy, .57) * shadow * .7);
        // 陽光從葉縫落下來的光斑：橫長的一塊一塊，邊緣俐落
        float spot = texture2D(brush, vec2(p.x * .026 + p.y * .012, p.y * .047) + vec2(-flow * .0010, .13)).r * .74 + near.r * .26, dapple = cut(spot, .535) * smoothstep(0., .6, beam);
        c = mix(c, mix(c * 1.12, sunTint, .46), dapple * beam * .80 * (1. - mark.r * .7)); c = mix(c, sunTint, .22 * beam * cut(spot, .585));
        // 夜裡會亮的草和青苔，亮光從首領腳下一圈一圈往外走
        float beat = .55 + .45 * sin(time * 1.3 - length(p - vec2(3.4, -3.4)) * .75), grass = mossy(raw) * cut(near.r * .6 + near.b * .4, .50);
        c = mix(c, lume, moss * grass * (.10 + .22 * beat));
        // 日蝕的光映在正前方的地上
        vec3 toward = vAt - cameraPosition; float aside = (toward.x / -toward.z + .012) / (.07 + .05 * near.r); c += rim * exp(-aside * aside) * .12 * smoothstep(.55, 1., eclipse);
        gl_FragColor = vec4(airy(c, vFar * .62) * (1. + flash * .22), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 1.2;
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}

/** 斜斜照進來的陽光：[橫向, 遠近, 多寬, 多亮]。只在樹後面和首領後面，不會洗掉角色。 */
const beams = [[-10.5, -8.8, 2.1, .9], [-6.4, -8.2, 3.0, 1], [-1.6, -8.6, 1.7, .7], [2.6, -8.8, 2.6, .55], [-8.6, -5.4, 1.3, .55]] as const;
export function sunbeams(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial>[] {
  return beams.map(([x, z, wide, power], i) => {
    const mesh = new Mesh(new PlaneGeometry(wide, 16), new ShaderMaterial({
      uniforms: { ...air.uniforms, ...look, power: { value: power }, seed: { value: i * .37 } }, ...cutout, side: DoubleSide,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform sampler2D brush; uniform vec3 sunTint; uniform float beam, power, seed, flow; varying vec2 vUv;
        void main() {
          if (beam < .01) discard;
          float bar = texture2D(brush, vec2(vUv.x * .22 + seed, .3 + flow * .0016)).r, side = smoothstep(0., .22, vUv.x) * smoothstep(1., .78, vUv.x);
          float a = side * (.35 + .9 * smoothstep(.40, .62, bar)) * smoothstep(.10, .42, vUv.y) * smoothstep(1., .8, vUv.y) * power * beam * .30;
          gl_FragColor = vec4(sunTint, 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * .35);
        }`,
    }));
    mesh.position.set(x, 4.2, z); mesh.rotation.z = .80; mesh.renderOrder = i > 3 ? -2 : -4; mesh.frustumCulled = false;
    return mesh;
  });
}

/** 貼著地的霧：[遠近, 下緣, 高, 濃度, 往旁邊飄多快]。 */
const banks = [[-15, -.6, 3.4, 1, .010], [-8.6, -.3, 1.7, .8, .016], [-5.6, -.3, 1.1, .5, -.012]] as const;
export function mists(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial>[] {
  return banks.map(([z, low, tall, thick, speed], i) => {
    const mesh = new Mesh(new PlaneGeometry(70, tall), new ShaderMaterial({
      uniforms: { ...air.uniforms, ...look, thick: { value: thick }, speed: { value: speed } }, ...cutout,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform sampler2D brush; uniform vec3 mistTint; uniform float mist, thick, speed, flow; varying vec2 vUv;
        void main() {
          float puff = texture2D(brush, vec2(vUv.x * 1.7 + flow * speed, vUv.y * .10 + ${(i * .31).toFixed(2)})).r * .65 + texture2D(brush, vec2(vUv.x * 4.3 - flow * speed * .6, vUv.y * .20 + .5)).r * .35;
          float top = smoothstep(0., .30, vUv.y) * smoothstep(.35 + puff * .9, .10 + puff * .55, vUv.y), a = clamp(top * mist * thick * (.35 + 1.1 * smoothstep(.36, .66, puff)), 0., .9);
          if (a < .004) discard;
          gl_FragColor = vec4(mistTint, 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
        }`,
    }));
    mesh.position.set(0, low + tall / 2, z); mesh.renderOrder = [-8, -3.5, -2.5][i]!; mesh.frustumCulled = false;
    return mesh;
  });
}
