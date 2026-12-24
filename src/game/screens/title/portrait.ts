import { Mesh, PlaneGeometry, ShaderMaterial, type Texture } from 'three';

/**
 * 立繪平面：圍巾和髮尾隨風擺動、身體微微呼吸。範圍用貼圖座標框出來，對位以 make-textures.mjs 的裁切為準。
 */
export function portrait(texture: Texture, calm: boolean): Mesh {
  texture.premultiplyAlpha = true;
  const image = texture.image as { width: number; height: number }, height = 1.74, width = height * image.width / image.height;
  const material = new ShaderMaterial({
    uniforms: { map: { value: texture }, time: { value: 0 }, sway: { value: calm ? 0 : 1 } },
    vertexShader: `
      uniform float time, sway; varying vec2 vUv;
      void main() {
        vUv = uv; vec3 p = position; float down = 1. - uv.y;
        // 圍巾：越往左擺得越大，手和袖子不動
        float scarf = smoothstep(.62, .0, uv.x) * smoothstep(.10, .16, down) * smoothstep(.47, .40, down);
        p.y += sway * scarf * (.045 * sin(time * 2.1 + uv.x * 7.) + .018 * sin(time * 3.7 + uv.x * 12. + down * 9.));
        p.x += sway * scarf * .02 * sin(time * 1.7 + down * 14.);
        // 髮絲
        float hair = smoothstep(.13, .0, down) * smoothstep(.02, .10, abs(uv.x - .76));
        p.x += sway * hair * .006 * sin(time * 1.9 + uv.y * 20.);
        // 呼吸：胸口以上微微起伏
        p.y += sway * .0045 * sin(time * 1.6) * smoothstep(.45, .15, down);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D map; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv);
        if (c.a < .004) discard;
        gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(width, height, 40, 56), material);
  mesh.position.set(.35, 3.2 + height / 2, 15.1);
  mesh.renderOrder = 10;
  const start = performance.now();
  mesh.onBeforeRender = () => { material.uniforms.time!.value = (performance.now() - start) / 1000; };
  return mesh;
}
