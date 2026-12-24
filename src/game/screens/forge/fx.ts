// 打鐵的特效：鐵砧上燒紅的鐵（一下比一下像劍）和敲出來的火星。
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, Mesh, PlaneGeometry, ShaderMaterial, type Texture } from 'three';
import { anvil } from '../../stage/sets/forge/layout';

const most = 140, gravity = 7;
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number }

/** `group` 掛在畫面自己的 layer 上，離開時由外殼一起釋放。 */
export function forgeFx(group: Group) {
  const sparks: Spark[] = [], spots = new BufferAttribute(new Float32Array(most * 18), 3).setUsage(DynamicDrawUsage), tone = new BufferAttribute(new Float32Array(most * 6), 1).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry().setAttribute('position', spots).setAttribute('tone', tone);
  const flecks = new Mesh(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    vertexShader: 'attribute float tone; varying float vTone; void main() { vTone = tone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float vTone; void main() { gl_FragColor = vec4(mix(vec3(1., .25, .02), vec3(1., .93, .62), vTone), min(1., vTone * 1.7));
      #include <colorspace_fragment>
    }`,
  }));
  flecks.frustumCulled = false; flecks.renderOrder = 20; flecks.visible = false;

  // 燒紅的鐵：一團熱光，加上劍的輪廓。heat 0 是沒有。
  const glow = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: { heat: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float heat; varying vec2 vAt; void main() { float r = length(vAt), a = pow(max(0., 1. - r), 2.); gl_FragColor = vec4(mix(vec3(1., .32, .04), vec3(1., .9, .6), a), a * min(1.4, heat));
      #include <colorspace_fragment>
    }`,
  }));
  const bar = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, uniforms: { map: { value: null as Texture | null }, heat: { value: 0 }, shape: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float heat, shape; varying vec2 vUv;
      void main() {
        // 一開始是一根粗胚，越敲越接近劍的輪廓。
        vec2 q = (vUv - .5) * vec2(2.1, 3.); float blank = smoothstep(1., .75, length(q * vec2(1., 1.7)));
        float a = mix(blank, texture2D(map, vUv).a, shape); if (a < .02 || heat <= 0.) discard;
        vec3 c = mix(vec3(1., .28, .03), vec3(1., .78, .25), clamp(heat, 0., 1.)); c = mix(c, vec3(1., .97, .85), clamp(heat - 1., 0., 1.));
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  }));
  glow.renderOrder = 18; bar.renderOrder = 19; glow.visible = bar.visible = false;
  glow.position.set(anvil.x, anvil.top + .05, .02); bar.position.set(anvil.x + .05, anvil.top + .06, .03);
  group.add(glow, bar, flecks);

  let heat = 0, goal = 0, seed = 1;
  // 不用 Math.random：同樣的演出每次一樣，截圖對得起來。
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  return {
    /** 放上一塊燒紅的鐵，`blade` 是要打的那把劍。 */
    begin(blade: Texture | null) {
      seed = 1; heat = goal = .55;
      (bar.material.uniforms.map as { value: Texture | null }).value = blade;
      bar.material.uniforms.shape!.value = 0;
      glow.visible = bar.visible = true;
    },
    /** 第幾下（1～3）敲在哪。 */
    strike(x: number, y: number, hit: number) {
      goal = [.55, .8, 1.15, 2][hit]!; heat = goal + .5;
      bar.material.uniforms.shape!.value = bar.material.uniforms.map!.value ? [0, .3, .75, 1][hit] : 0;
      for (let i = 0; i < 22 + hit * 16; i++) {
        if (sparks.length === most) sparks.shift();
        const angle = .08 + random() * 2.98, speed = 1.6 + random() * (2.2 + hit * .9);
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * .9, age: 0, life: .28 + random() * .42, size: .012 + random() * .016 });
      }
    },
    step(seconds: number) {
      if (heat > goal) heat = Math.max(goal, heat - seconds * 2.4);
      glow.material.uniforms.heat!.value = heat * .85;
      glow.scale.set(1.1 + heat * .55, .55 + heat * .4, 1);
      bar.material.uniforms.heat!.value = heat;
      bar.scale.set(1.05 + .4 * bar.material.uniforms.shape!.value, .34, 1);
      let n = 0;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]!;
        s.age += seconds;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        s.vy -= gravity * seconds; s.x += s.vx * seconds; s.y += s.vy * seconds;
      }
      const at = spots.array as Float32Array, tones = tone.array as Float32Array;
      for (const s of sparks) {
        // 沿著飛的方向拉成一小條。
        const speed = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / speed, uy = s.vy / speed, long = s.size + speed * .026, k = 1 - s.age / s.life, w = s.size * (.4 + .6 * k);
        const ax = s.x - ux * long, ay = s.y - uy * long, px = -uy * w, py = ux * w;
        const corners = [s.x + px, s.y + py, s.x - px, s.y - py, ax, ay, s.x + px, s.y + py, s.x + ux * w * 2, s.y + uy * w * 2, s.x - px, s.y - py];
        for (let v = 0; v < 6; v++) { at.set([corners[v * 2]!, corners[v * 2 + 1]!, .05], n * 18 + v * 3); tones[n * 6 + v] = v === 2 ? k * .3 : k; }
        n++;
      }
      spots.needsUpdate = tone.needsUpdate = true;
      geometry.setDrawRange(0, n * 6);
      flecks.visible = n > 0;
    },
    clear() {
      heat = goal = 0; sparks.length = 0;
      glow.visible = bar.visible = flecks.visible = false;
      (bar.material.uniforms.map as { value: Texture | null }).value = null;
    },
    /** 還在天上的火星數，測試用。 */
    get flying() { return sparks.length; },
  };
}
