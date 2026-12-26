import { BufferAttribute, BufferGeometry, Mesh, MirroredRepeatWrapping, PlaneGeometry, ShaderMaterial, type Texture } from 'three';
import { type Air, airy } from '../../air';
import { strips } from './atlas';
import { cutout } from './cards';

/** 每一條雲：離鏡頭多遠、整條重複一次多寬、下緣多低（公尺）、往旁邊飄多快、從圖的哪裡開始。 */
interface Bank { readonly strip: 0 | 1 | 2; readonly z: number; readonly span: number; readonly low: number; readonly speed: number; readonly from: number }
/** 遠的一條在浮島後面，近的幾條在前面，瀑布才會落進雲裡。 */
export const farBanks: readonly Bank[] = [{ strip: 0, z: -430, span: 560, low: -20, speed: .5, from: .1 }, { strip: 0, z: -330, span: 390, low: -21, speed: .7, from: .55 }];
export const nearBanks: readonly Bank[] = [{ strip: 1, z: -190, span: 190, low: -17.5, speed: 1, from: .2 }, { strip: 2, z: -112, span: 92, low: -14.4, speed: 1.3, from: .62 }];

/** 平台外面一條條慢慢飄過去的雲。顏色照受光、背光重新上，換天色時整片雲海一起變。 */
export function clouds(air: Air, look: ShaderMaterial['uniforms'], banks: readonly Bank[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  (look.banks!.value as Texture).wrapS = MirroredRepeatWrapping;
  const at: number[] = [], uv: number[] = [], go: number[] = [];
  for (const { strip, z, span, low, speed, from } of banks) {
    const { v, h, ratio } = strips[strip], half = (14 - z) * 1.05, tall = span * ratio;
    for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as const) { at.push(i * half, low + j * tall, z); uv.push(i * half / span + from, v + j * h); go.push(speed / span, j, tall * .03); }
  }
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['go', go, 3]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout,
    vertexShader: `
      attribute vec3 go; uniform float flow; varying vec2 vUv; varying float vHigh, vFar, vAz;
      void main() { vUv = uv + vec2(flow * go.x, 0.); vHigh = go.y; vec3 p = position; p.y += go.z * sin(flow * .3 + position.z); vAz = p.x / (14. - p.z); vec4 view = viewMatrix * vec4(p, 1.); vFar = -view.z; gl_Position = projectionMatrix * view; }`,
    fragmentShader: `
      uniform sampler2D banks; uniform vec3 cloudLit, cloudShade, cloudDeep, rim; uniform vec2 sunAt; uniform float eclipse, flash; varying vec2 vUv; varying float vHigh, vFar, vAz; ${airy}
      void main() {
        vec4 t = texture2D(banks, vUv); if (t.a < .004) discard;
        float bright = smoothstep(.56, .97, t.r);
        vec3 c = mix(cloudShade, cloudLit, bright); c = mix(cloudDeep, c, smoothstep(.02, .55, vHigh));
        // 日蝕時正下方的雲頂映著光圈
        c = mix(c, rim, .7 * eclipse * bright * exp(-pow((vAz - sunAt.x) / .16, 2.)));
        c = mix(c, haze, .5 * smoothstep(90., 480., vFar)) * (1. + flash * .45);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a;
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/** 雲與雲之間看下去的深處：一大片平的雲霧，一路鋪到地平線。 */
export function abyss(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(2600, 1000, 1, 40), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      uniform sampler2D brush; uniform vec3 cloudShade, cloudDeep; uniform float flow; varying vec3 vAt; varying float vFar; ${airy}
      void main() {
        float puffs = texture2D(brush, vAt.xz * vec2(.0042, .0070) + vec2(flow * .0016, 0.)).r, fine = texture2D(brush, vAt.xz * vec2(.012, .021) + vec2(flow * .003, .3)).r;
        vec3 c = mix(cloudDeep, cloudShade, smoothstep(.40, .66, puffs * .7 + fine * .3)); c = mix(c, haze, .85 * smoothstep(120., 700., vFar));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -17, -515);
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  return mesh;
}
