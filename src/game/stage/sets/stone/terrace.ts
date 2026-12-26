import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';

/** 平台到哪裡為止（z）。角色站在 z=0，鏡頭在 z=14 往 -z 看。 */
export const cliffZ = -9.4;

/** 岩島頂上的石板平台：石板、石縫、裂紋、苔草和崖邊的草帶，全部在同一個材質裡。 */
export function terrace(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 32), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      uniform sampler2D brush, prints; uniform float time, flow, shadow, eclipse, flash, ember, glint; uniform vec3 slab, slabDark, joint, grass, grassDark, shadeTint, rim, amber; varying vec3 vAt; varying float vFar; ${airy}
      float cut(float v, float at) { float w = fwidth(v) * .8 + .012; return smoothstep(at - w, at + w, v); }
      float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      void main() {
        vec2 p = vAt.xz; vec4 wide = texture2D(brush, p * .021), near = texture2D(brush, p * vec2(.062, .085)), fine = texture2D(brush, p * vec2(.17, .21));
        // ── 崖邊：大彎小彎，外面就是雲海 ──
        float rough = (texture2D(brush, vec2(p.x * .012 + .3, .21)).r - .5) * 3.4 + (texture2D(brush, vec2(p.x * .075, .63)).r - .5) * 1.3, inland = p.y - (${cliffZ.toFixed(1)} + rough), w = fwidth(inland);
        float solid = smoothstep(-w, w, inland); if (solid < .004) discard;
        // ── 石板：一排排錯開，每塊大小和深淺都不一樣 ──
        vec2 q = p + (near.rb - .5) * vec2(.10, .12); float row = floor(q.y / 2.7), deep = fract(q.y / 2.7), size = 3.9 + 1.5 * hash(row + 3.), along = q.x / size + hash(row) * 7., col = floor(along), across = fract(along), tone = hash(row * 17. + col);
        float dx = min(across, 1. - across) * size, dy = min(deep, 1. - deep) * 2.7, gap = min(dx, dy), thin = .010 + .022 * near.r * near.r;
        vec3 c = mix(slab, slabDark, .34 * cut(near.r * .7 + fine.r * .3 + (tone - .5) * .12, .50));
        // 風化的深色塊：橫向的大筆觸，邊緣俐落
        float worn = texture2D(brush, vec2(p.x * .045 + p.y * .012, p.y * .062 + near.r * .04)).r * .72 + fine.b * .28; c = mix(c, slabDark * .97, .85 * cut(worn + (tone - .5) * .08, .515));
        c *= .97 + .06 * tone; c = mix(c, slab * 1.05, .45 * cut(1. - texture2D(brush, vec2(p.x * .05, p.y * .09 + near.r * .05)).b, .60));
        // 石板邊緣受光的一道亮邊，在石縫旁邊
        float line = 1. - smoothstep(thin, thin + max(.012, fwidth(gap)), gap), lip = (1. - smoothstep(thin + .05, thin + .05 + max(.02, fwidth(gap)), gap)) * (1. - line);
        c = mix(c, slab * 1.10, .55 * lip); c = mix(c, joint, .85 * line * smoothstep(60., 20., vFar));
        // 裂紋：只有幾塊石板有
        #if LEVEL > 0
          float web = texture2D(brush, p * vec2(.036, .050) + .17).g, torn = step(.62, hash(row * 5. + col * 3.)) * smoothstep(.50, .62, near.r);
          float split = (1. - smoothstep(.008, .020 + fwidth(web), web)) * torn; c = mix(c, joint, .62 * split);
          c *= 1. - .06 * step(.80, texture2D(brush, p * .33).a) * smoothstep(26., 12., vFar);
        #else
          float split = 0.;
        #endif
        // 石縫裡的琥珀光：一明一暗地流過去
        float beat = .62 + .38 * sin(flow * .9 - length(p - vec2(3.6, 0.)) * .55), glow = ember * beat * max(line, split * .8);
        c = mix(c, amber * 1.12, clamp(glow * 1.05, 0., 1.)); c += amber * ember * beat * .16 * (1. - smoothstep(0., .42, gap));
        // ── 草：崖邊一帶，加上從石縫和兩側長出來的幾塊 ──
        vec2 at = vec2(p.x + 40., p.y + 20.) / vec2(80., 32.); vec4 mark = texture2D(prints, clamp(at, 0., 1.));
        float blade = (texture2D(brush, vec2(p.x * .62, p.y * .20)).a - .5) * .045, spread = smoothstep(3.0, .2, inland) * .72 + smoothstep(9., 15., abs(p.x - .5)) * .30 + mark.g * .42 + wide.r * .42 + near.r * .22 + .16 * (1. - smoothstep(.0, .16 + .3 * near.g, gap)) * smoothstep(.45, .62, wide.r) + blade;
        float lawn = cut(spread, .73), rimmed = cut(spread, .715) - lawn;
        float tuft = near.r * .5 + fine.r * .35 + texture2D(brush, vec2(p.x * .30, p.y * .11 + near.r * .08)).b * .3;
        vec3 turf = mix(grassDark, grass, cut(tuft, .56)); turf = mix(turf, grass * 1.14, .6 * cut(tuft, .68));
        c = mix(c, c * mix(shadeTint, vec3(1.), .45), .75 * rimmed); c = mix(c, turf, lawn);
        // 崖口最外緣一道暗邊，平台才有厚度
        c = mix(c, mix(grassDark, shadeTint, .45), smoothstep(.20 + .1 * near.r, .02, inland) * .8);
        // ── 立牌的影子、飄過去的雲影 ──
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.25 + shadow));
        float cloud = cut(texture2D(brush, p * vec2(.0050, .0100) + vec2(time * .0011, .4)).r, .56); c = mix(c, c * mix(shadeTint, vec3(1.), .72), cloud * shadow * .5);
        // 日蝕：正前方的石板映著光圈
        vec3 toward = vAt - cameraPosition; float path = exp(-pow((toward.x / -toward.z + .02) / (.07 + .05 * near.r), 2.)); c += rim * path * .16 * smoothstep(.55, 1., eclipse) * (1. - lawn);
        c = airy(c, vFar * .62) * (1. + flash * .22);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * solid;
      }`,
    defines: { LEVEL: 2 },
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 4;
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}
