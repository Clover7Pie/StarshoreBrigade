// 定格：背景壓暗、集中線射向打中的地方。畫在背景和角色之間，角色和劍光還是原本的亮度。
import { Color, CustomBlending, AddEquation, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';

export class Veil {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private born = 0;
  private life = 0;
  private power = 0;
  private lines = 0;

  constructor(order: number) {
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { dim: { value: 0 }, lines: { value: 0 }, beat: { value: 0 }, center: { value: new Vector2(.5, .5) }, aspect: { value: 2 }, tint: { value: new Color('#ffffff') }, night: { value: new Color('#0a0b2c') } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader,
      transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** power 是壓暗的程度 0～1，x、y 是集中的那一點（畫面比例，左上是原點），lines 是集中線多亮。 */
  drop(now: number, power: number, life: number, [x, y]: readonly [number, number], tint: string, lines = power) {
    this.born = now; this.life = life; this.power = power; this.lines = lines;
    this.mesh.material.uniforms.center!.value.set(x, 1 - y); this.mesh.material.uniforms.tint!.value.set(tint);
  }
  at(now: number, aspect: number) {
    const age = this.life ? (now - this.born) / this.life : 1, { uniforms } = this.mesh.material, on = age >= 0 && age < 1;
    this.mesh.visible = on || !this.mesh.userData.warm;
    if (!on) { uniforms.dim!.value = uniforms.lines!.value = 0; return; }
    // 前四成停住不動，後面才退掉
    const left = 1 - Math.max(0, (age - .4) / .6) ** 1.5;
    uniforms.dim!.value = this.power * .82 * left; uniforms.lines!.value = this.lines * left; uniforms.beat!.value = Math.floor((now - this.born) / 45); uniforms.aspect!.value = aspect;
  }
  clear() { this.life = 0; }
}
const fragmentShader = `
  uniform float dim, lines, beat, aspect; uniform vec2 center; uniform vec3 tint, night; varying vec2 vUv;
  float rnd(float n) { return fract(sin(n * 127.1 + beat * 31.7) * 43758.5453); }
  void main() {
    vec2 p = (vUv - center) * vec2(aspect, 1.); float r = length(p), a = atan(p.y, p.x) / 6.28318 + .5, on = 0.;
    for (int i = 0; i < 2; i++) { float n = i == 0 ? 90. : 47., cell = floor(a * n), k = abs(fract(a * n) - .5) * 2., from = .30 + .5 * rnd(cell + float(i) * 200.); on = max(on, smoothstep(from, from + .5, r) * step(.52, rnd(cell * 1.7 + 9.)) * smoothstep(1., .82, k + .28)); }
    float haze = dim * mix(.55, 1., smoothstep(.05, .8, r)), light = on * lines * .85;
    vec3 c = mix(night, tint, .10 * (1. - smoothstep(0., .7, r)));
    gl_FragColor = vec4(mix(c, tint, light), 1.);
    #include <colorspace_fragment>
    float alpha = max(haze, light);
    gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
  }`;
