import { LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';

/**
 * 四種可以無縫重複的筆觸，進場時在顯示卡上畫一次，之後各種材質都從這張取，
 * 手機不必每個像素重算雜訊，遠處也由多層縮圖處理，不會閃。
 * R 雲霧般的起伏、G 泡沫網（0 是線、1 是洞中央）、B 橫向筆觸、A 細碎顆粒。
 */
export class Brush {
  readonly target = new WebGLRenderTarget(512, 512, {
    depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping,
    magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8,
  });
  get texture() { return this.target.texture; }

  paint(renderer: WebGLRenderer) {
    drawOnce(renderer, this.target, `
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float wrapped(vec2 p, vec2 n) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(mod(i, n)), hash(mod(i + vec2(1, 0), n)), f.x), mix(hash(mod(i + vec2(0, 1), n)), hash(mod(i + vec2(1, 1), n)), f.x), f.y);
      }
      float cloud(vec2 u, vec2 n) { return wrapped(u * n, n) * .5 + wrapped(u * n * 2. + 3., n * 2.) * .27 + wrapped(u * n * 4. + 7., n * 4.) * .15 + wrapped(u * n * 8. + 1., n * 8.) * .08; }
      float lace(vec2 u, float n) {
        vec2 p = u * n, i = floor(p), f = fract(p); float a = 8., b = 8.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y), c = mod(i + g, n), o = vec2(hash(c), hash(c + 37.)) * .86 + .07; float d = length(g + o - f);
          if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
        return b - a;
      }
      void main() {
        vec2 bend = vec2(wrapped(vUv * 6., vec2(6.)), wrapped(vUv * 6. + 11., vec2(6.))) * .07;
        gl_FragColor = vec4(cloud(vUv, vec2(6.)), clamp(lace(vUv + bend, 9.) * 1.5, 0., 1.), cloud(vUv + bend * .4, vec2(3., 22.)), wrapped(vUv * 96., vec2(96.)));
      }`);
  }
  dispose() { this.target.dispose(); }
}

/** 用一段像素著色器把整張目標畫滿一次。 */
export function drawOnce(renderer: WebGLRenderer, target: WebGLRenderTarget, fragmentShader: string, uniforms: ShaderMaterial['uniforms'] = {}) {
  const scene = new Scene(), quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms, blending: NoBlending, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 vUv;' + fragmentShader,
  }));
  quad.frustumCulled = false;
  scene.add(quad);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, new OrthographicCamera());
  renderer.setRenderTarget(before);
  quad.geometry.dispose();
  quad.material.dispose();
}
