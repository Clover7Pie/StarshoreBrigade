import { BackSide, CylinderGeometry, Mesh, MirroredRepeatWrapping, ShaderMaterial, type Texture, Vector2 } from 'three';
import type { Air } from '../../air';

/** 太陽（日蝕）在正前方的方向：往右偏多少弧度、仰角的正切。鏡位和雲洞都照這個位置擺。 */
export const sunAt = new Vector2(-.02, .074);
/** 兩張天空各自涵蓋的水平弧度，以及圖高對應的仰角正切。 */
const fair = { span: 1.07, tall: .36 }, storm = { span: 1.12, tall: .292, hole: 1 - 338 / 560 };

/** 依方向取天空顏色。 */
export const skyLook = `
  uniform sampler2D fairMap, stormMap; uniform float storm, wander, churn; uniform vec3 skyTint, skyTop, haze; uniform vec2 sunAt;
  vec3 skyLook(float az, float high) {
    vec2 a = vec2(az / ${fair.span.toFixed(3)} + .5 + wander, clamp(high / ${fair.tall.toFixed(3)}, .004, .99));
    vec3 c = texture2D(fairMap, a).rgb;
    // 暴風雲繞著雲洞慢慢轉：兩份錯開時間的位移互相接手，看不到重來的那一刻
    vec2 from = vec2(az, high) - sunAt; float r = length(from) + .05;
    vec2 spin = vec2(-from.y * 1.5, from.x * .6) / r; vec3 dark = vec3(0.);
    for (int i = 0; i < 2; i++) {
      float t = fract(churn + float(i) * .5); vec2 q = from - spin * (t - .5) * .055;
      vec2 b = vec2(q.x / ${storm.span.toFixed(3)} + .4916, max(q.y / ${storm.tall.toFixed(3)} + ${storm.hole.toFixed(4)}, .004));
      dark += texture2D(stormMap, b).rgb * (1. - abs(2. * t - 1.));
    }
    // 亮的雲先被蓋掉，換天時像雲湧上來，不是整張淡入
    float bright = dot(dark, vec3(.3, .5, .2)), cover = smoothstep(0., 1., clamp(storm * 1.7 - (1. - bright) * .7, 0., 1.));
    c = mix(c, dark, cover) * skyTint;
    // 暴風雲的圖比較矮，上緣在仰角 .25：再往上是鏡射的雲，趁還看不出對稱就淡成天頂的顏色
    c = mix(c, skyTop, smoothstep(mix(.24, .15, storm), mix(.42, .31, storm), high));
    return mix(c, haze, .75 * smoothstep(.040, -.004, high));
  }`;

/** 天空：圍在鏡頭外的圓筒，跟著鏡頭走。日蝕的光圈也畫在這裡。 */
export function sky(air: Air, look: ShaderMaterial['uniforms']): Mesh<CylinderGeometry, ShaderMaterial> {
  for (const key of ['fairMap', 'stormMap']) (look[key]!.value as Texture).wrapS = MirroredRepeatWrapping;
  (look.stormMap!.value as Texture).wrapT = MirroredRepeatWrapping;
  const mesh = new Mesh(new CylinderGeometry(600, 600, 1200, 40, 1, true), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `
      ${skyLook} uniform sampler2D brush; uniform float time, eclipse, flash, storming; varying vec3 vDir;
      void main() {
        float az = atan(vDir.x, -vDir.z), high = vDir.y / length(vDir.xz);
        vec3 c = skyLook(az, high);
        vec2 p = (vec2(az, high) - sunAt) / .036; float r = length(p), w = fwidth(r) * 1.2, seen = smoothstep(0., .10, eclipse);
        // 只用整張畫面都相同的條件分支：依像素分支時，交界處的 fwidth 會出錯，冒出亮線
        if (eclipse > 0.) {
          // 月亮從右上滑進來；蝕越多，剩下的光越少，光暈越明顯
          float shift = 2.15 * (1. - eclipse), bite = length(p - vec2(.74, .67) * shift), total = smoothstep(.72, 1., eclipse);
          float disc = smoothstep(1. + w, 1. - w, r), moon = smoothstep(1.03 - w, 1.03 + w, bite);
          float angle = atan(p.y, p.x), ray = textureLod(brush, vec2(angle * .1592 * 3., .37 + time * .006), 1.).r * .6 + textureLod(brush, vec2(angle * .1592 * 8., .81 - time * .009), 1.).r * .4;
          float veil = storming * (1. - total), halo = exp(-max(r - 1., 0.) * mix(2.2, 1.7 + 2.6 * (1. - ray), total)) * (1. - .55 * veil);
          vec3 gold = vec3(1., .80, .42), pale = vec3(1., .96, .84), violet = vec3(.62, .45, 1.);
          c = mix(c, c * mix(vec3(1.), vec3(.60, .54, .80), total), seen * smoothstep(9., 1., r) * .7);
          c += seen * (halo * mix(gold * .45, pale * .92, total) + violet * .30 * total * exp(-max(r - 1., 0.) * .32));
          // 光圈照亮附近的雲緣
          c += seen * gold * .42 * smoothstep(.34, .72, dot(c, vec3(.33))) * exp(-max(r - 1., 0.) * .22);
          c = mix(c, mix(pale, gold, .25) * 1.08, disc * moon * seen * (1. - .45 * veil));
          vec3 dark = mix(c, vec3(.075, .05, .17), mix(.45, 1., total));
          c = mix(c, dark, disc * (1. - moon) * seen);
          // 全蝕時邊上一圈亮線，左上角一點鑽石光
          c += total * seen * pale * (smoothstep(.10, .0, abs(r - 1.03)) * .9 + exp(-dot(p - vec2(-.70, .74), p - vec2(-.70, .74)) * 14.) * (1.1 + .15 * sin(time * 2.1)) * smoothstep(.93, 1.02, r));
        }
        // 閃電只照亮雲層，左右輪流
        float side = smoothstep(.75, .0, abs(az - .42 * sign(sin(floor(time * .5) * 12.9))));
        c += flash * storming * side * smoothstep(.0, .22, high) * vec3(.50, .56, .72);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    side: BackSide, depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}
