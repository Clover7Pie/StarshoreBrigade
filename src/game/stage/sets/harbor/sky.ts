import { BackSide, CylinderGeometry, Mesh, MirroredRepeatWrapping, ShaderMaterial, type Texture } from 'three';
import { noise } from '../../noise';

/** 晴天圖涵蓋的水平角度（弧度）。高度依圖片比例換算，底邊對齊海平線。 */
const span = 1.62;
/** 暴風圖涵蓋的角度與高度，雲洞在圖上的高度。 */
const storm = { span: 1.3, tall: .42, hole: 1 - 338 / 560 };
/** 黑日的位置：往右偏幾弧度、仰角的正切。 */
const sunAt = [.205, .165] as const;

/** 天空：圍在鏡頭外的圓筒，跟著鏡頭走。左右用鏡射接續，圖片上緣再往上接純色。 */
export function sky(fair: Texture, dark: Texture, look: ShaderMaterial['uniforms']): Mesh<CylinderGeometry, ShaderMaterial> {
  fair.wrapS = dark.wrapS = MirroredRepeatWrapping;
  const { width, height } = fair.image as { width: number; height: number };
  const mesh = new Mesh(new CylinderGeometry(500, 500, 700, 48, 1, true), new ShaderMaterial({
    uniforms: { ...look, map: { value: fair }, stormMap: { value: dark } },
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform sampler2D map, stormMap; uniform float time, wander, wash, storm, eclipse, rainbow; uniform vec3 skyLow, skyHigh, cloud, cloudShade, skyTop, stormTint; varying vec3 vDir; ${noise}
      void main() {
        float az = atan(vDir.x, -vDir.z), up = vDir.y / length(vDir.xz), high = up / ${(span * height / width).toFixed(4)};
        vec3 c = texture2D(map, vec2(az / ${span.toFixed(3)} + .5 + wander, clamp(high, .004, .985))).rgb;
        // 換色：雲又白又淡，天比較藍，分開染，雲的形狀不變
        float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b)), puff = smoothstep(.62, .22, (most - least) / most) * smoothstep(.35, .85, dot(c, vec3(.33)));
        vec3 air = mix(skyLow, skyHigh, smoothstep(-.05, .95, high));
        c = mix(c, mix(air, mix(cloudShade, cloud, smoothstep(.55, .95, dot(c, vec3(.4, .4, .2)))), puff * .92), wash);
        c = mix(c, skyTop, smoothstep(.86, 1.25, high));
        // 暴風雲：亮的地方先被蓋掉，像雲湧上來
        vec2 from = vec2(az, up) - vec2(${sunAt.join(', ')});
        vec3 heavy = texture2D(stormMap, vec2(from.x / ${storm.span.toFixed(3)} + .5 + sin(time * .021) * .012, clamp(from.y / ${storm.tall.toFixed(3)} + ${storm.hole.toFixed(4)}, .004, .985))).rgb;
        heavy = mix(heavy, skyTop, smoothstep(.27, .46, up)) * stormTint;
        float cover = smoothstep(0., 1., clamp(storm * 1.7 - (1. - dot(heavy, vec3(.3, .5, .2))) * .7, 0., 1.));
        c = mix(c, mix(heavy, skyLow, .55 * smoothstep(.045, -.004, up)), cover);
        // 黑日：全黑的圓、金色的光圈和放射的日冕
        float r = length(from) / .046, w = fwidth(r) * 1.2;
        if (eclipse > 0.) {
          float angle = atan(from.y, from.x), ray = noise(vec2(angle * 3.4 + 20., 3. + time * .11)) * .6 + noise(vec2(angle * 9.1 + 50., 9. - time * .16)) * .4;
          vec3 gold = vec3(1., .78, .40), pale = vec3(1., .95, .82);
          float halo = exp(-max(r - 1., 0.) * (1.15 + 2.1 * (1. - ray)));
          c = mix(c, c * vec3(.62, .55, .82), eclipse * smoothstep(9., 1., r) * .6);
          c += eclipse * (pale * halo * .95 + gold * .26 * exp(-max(r - 1., 0.) * .42) + gold * .35 * smoothstep(.25, .6, dot(c, vec3(.33))) * exp(-max(r - 1., 0.) * .25));
          c = mix(c, vec3(.05, .03, .13), eclipse * smoothstep(1. + w, 1. - w, r));
          c += eclipse * pale * smoothstep(.09, .0, abs(r - 1.03)) * .8;
        }
        // 彩虹：從左邊的山丘跨到海上
        if (rainbow > 0.) {
          float arc = (length((vec2(az, up) - vec2(-.10, -.11)) * vec2(1., 1.12)) - .355) / .034;
          vec3 band = clamp(abs(mod((1. - arc) * .78 * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
          float seen = smoothstep(0., .22, arc) * smoothstep(1., .78, arc) * smoothstep(.0, .06, up);
          c = mix(c, c * .62 + band * .52, rainbow * seen * .55);
        }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    side: BackSide, depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}
