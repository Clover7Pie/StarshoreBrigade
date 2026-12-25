import { AddEquation, Color, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Texture, Vector2, Vector4 } from 'three';

/**
 * 大立繪背後斜斜的一把劍。直接畫在螢幕上，換劍時從下面滑上來並亮一下。
 * 單位是 CSS 像素，y 往下。
 */
export class Poster {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly own = { map: { value: null as Texture | null }, view: { value: new Vector2(1, 1) }, spot: { value: new Vector4() }, glow: { value: new Color() }, turn: { value: 0 }, flash: { value: 0 }, fade: { value: 0 } };
  private place = { x: 0, y: 0, long: 1 };
  private ratio = 4;
  private age = 1;
  constructor(private readonly calm: boolean) {
    this.mesh = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
      uniforms: this.own, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: `uniform vec2 view; uniform vec4 spot; uniform float turn; varying vec2 vAt;
        void main() { vAt = uv * 1.3 - .15; vec2 p = position.xy * spot.zw * 1.3; float c = cos(turn), s = sin(turn); p = spot.xy + vec2(c * p.x - s * p.y, -(s * p.x + c * p.y)); gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., 0., 1.); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 glow; uniform vec4 spot; uniform float flash, fade; varying vec2 vAt;
        float cover(vec2 p) { return texture2D(map, clamp(p, 0., 1.)).a * step(0., p.x) * step(p.x, 1.) * step(0., p.y) * step(p.y, 1.); }
        void main() {
          vec4 t = texture2D(map, clamp(vAt, 0., 1.)) * step(0., vAt.x) * step(vAt.x, 1.) * step(0., vAt.y) * step(vAt.y, 1.);
          vec2 one = 5. / spot.zw; float around = 0.;
          for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 d = vec2(cos(a), sin(a)) * one; around += cover(vAt + d) + cover(vAt + d * 2.1) * .6; }
          around = min(1., around / 9.);
          vec3 c = t.rgb + vec3(1.) * flash * .8;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
          vec3 halo = mix(glow, vec3(1.), .55 + .4 * flash);
          float a = around * (1. - t.a) * (.62 + .38 * flash);
          gl_FragColor = vec4(gl_FragColor.rgb * t.a + halo * a, t.a + a) * fade;
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = .1; this.mesh.visible = false;
  }
  show(map: Texture, glow: string) {
    const { width, height } = map.image as { width: number; height: number };
    this.own.map.value = map; this.own.glow.value.set(glow).convertLinearToSRGB(); this.ratio = width / height; this.age = this.calm ? 1 : 0; this.mesh.visible = true;
    this.advance(0);
  }
  hide() { this.mesh.visible = false; }
  /** 劍的中心放哪裡、多長。 */
  put(x: number, y: number, long: number, width: number, height: number) { this.place = { x, y, long }; this.own.view.value.set(width, height); this.advance(0); }
  advance(ms: number) {
    this.age = Math.min(1, this.age + ms / 420);
    const { x, y, long } = this.place, late = (1 - this.age) ** 3, turn = Math.PI * .29;
    this.own.turn.value = turn;
    this.own.spot.value.set(x - Math.cos(turn) * late * long * .35, y + Math.sin(turn) * late * long * .35, long, long / this.ratio);
    this.own.flash.value = (1 - this.age) ** 2; this.own.fade.value = Math.min(1, this.age * 3 + (this.calm ? 1 : 0));
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
