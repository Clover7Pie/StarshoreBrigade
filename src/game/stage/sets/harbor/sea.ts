import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { noise } from '../../noise';

/** 平塗海面：由近到遠三段色，加上橫向筆觸、岸邊白沫和閃光。顏色跟著天色走。 */
export function sea(shoreZ: number, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(1600, 900), new ShaderMaterial({
    uniforms: { ...look, shore: { value: shoreZ } },
    vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float time, shore, glint, eclipse; uniform vec3 near, mid, far, light, haze; varying vec3 vWorld; ${noise}
      // 一層橫向筆觸；太密的地方淡掉，遠處不會閃爍
      float stroke(vec2 p, float cut) { float w = fwidth(p.y); return smoothstep(cut, cut + .05 + w * .4, fbm(p)) * smoothstep(1.1, .35, w); }
      void main() {
        vec2 p = vWorld.xz; float d = distance(p, cameraPosition.xz), t = time;
        vec3 c = mix(near, mid, smoothstep(12., 42., d + 5. * noise(p * vec2(.05, .3))));
        c = mix(c, far, smoothstep(38., 190., d));
        c = mix(c, c * vec3(.72, .86, .96), .55 * stroke(p * vec2(.09, .55) + vec2(t * .05, t * .10), .55));
        c = mix(c, light, .42 * stroke(p * vec2(.13, 1.0) + vec2(-t * .07, t * .16) + 31., .62));
        c = mix(c, light, .26 * stroke(p * vec2(.022, .13) + vec2(t * .02, t * .03) + 77., .60));
        c = mix(c, light, .22 * stroke(p * vec2(.006, .028) + vec2(-t * .006, t * .008) + 13., .60));
        // 閃光：左前方逆光處最多
        vec2 cell = p * vec2(.55, 1.3), id = floor(cell), q = fract(cell) - .5;
        float spark = step(.86, hash(id)) * smoothstep(.55, 1., sin(t * 2.4 + hash(id + 9.) * 40.)) * smoothstep(.30, .05, abs(q.x) + abs(q.y) * 1.6);
        c = mix(c, vec3(1.), min(1., glint) * spark * smoothstep(90., 30., d) * smoothstep(12., -30., p.x + 10.));
        // 黑日的光圈在海上拖出一道碎光
        float road = abs((p.x - cameraPosition.x) / max(1., cameraPosition.z - p.y) - .205);
        c += eclipse * light * .55 * smoothstep(.10, .0, road + .05 * noise(vec2(p.x * .3, p.y * .5 + t))) * smoothstep(.42, .6, noise(p * vec2(.12, .8) + vec2(0., t * .5)));
        float foam = p.y - shore + .35 * sin(p.x * .8 + t * .9) + .5 * noise(vec2(p.x * 1.2, t * .5));
        c = mix(c, light, .8 * smoothstep(-1.2, -1.1, foam));
        c = mix(c, haze, .55 * smoothstep(160., 520., d));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -1.1, shoreZ - 449);
  return mesh;
}
