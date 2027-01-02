import { AddEquation, CanvasTexture, Color, CustomBlending, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, type Object3D, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Texture, Vector2, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from './air';

export interface StandeeSpec {
  /**
   * 站在場景裡的平面圖。可以是貼圖、圖片或畫布；也可以是一組會動的 3D 物件（骨架小人、首領拆件），
   * 每格先畫成一張圖再放進場景，零件之間就不會各自有邊緣光或影子疊兩次。
   * 物件的原點是兩腳中間的地面，x 往右、y 往上，單位公尺，用不受光的材質即可。
   * 會跳起來的物件每格把兩隻腳的位置寫在 `userData.soles`（見 `Sole`），腳下的影子才知道離地多高。
   */
  readonly art: Texture | HTMLImageElement | HTMLCanvasElement | Object3D;
  /** 僅靠圖層順序、材質不讀寫深度的角色，暫存圖不需要深度附件。 */
  readonly layered?: boolean;
  /** 整張圖在場景裡多高，公尺。 */
  readonly height: number;
  /** 整張圖多寬，公尺。貼圖可以不寫，會照圖的比例；物件一定要寫，寬高要裝得下所有動作。 */
  readonly width?: number;
  /** 腳底在圖的多高，0 是下緣、1 是上緣。 */
  readonly foot?: number;
}

/** 一隻腳：腳掌中間的 x，和腳底離地多高，公尺。 */
export interface Sole { readonly x: number; readonly lift: number }

const isObject = (art: StandeeSpec['art']): art is Object3D => 'isObject3D' in art;
/** 地上的影子最多往外多遠要畫，公尺。 */
const margin = .5;

/** 站在場景裡的一個平面角色：吃場景的光色、邊緣光和霧，地上有投影與腳底的接觸陰影。由 `stage.stand()` 建立。 */
export class Standee {
  readonly root = new Group();
  readonly width: number;
  readonly height: number;
  private readonly foot: number;
  private readonly body: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly shade: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly spot = new Vector3();
  private readonly clearColor = new Color();
  private readonly own: { map: { value: Texture | null }; packed: { value: number }; size: { value: Vector2 }; foot: { value: number }; feet: { value: Vector3 }; facing: { value: number }; soles: { value: [Vector3, Vector3] }; glow: { value: Color }; glowing: { value: number }; fade: { value: number } };
  private readonly live: { scene: Scene; camera: OrthographicCamera; target: WebGLRenderTarget } | null = null;
  private readonly made: Texture | null = null;
  /** 會動的角色這一格沒有換姿勢，就沿用上次畫好的那張圖，省一次繪圖。大小變了還是會重畫。 */
  still = false;

  constructor(private readonly air: Air, { art, height, width, foot = 0, layered = false }: StandeeSpec) {
    let map: Texture;
    if (isObject(art)) {
      if (!width) throw Error('會動的角色要寫寬度');
      const target = new WebGLRenderTarget(4, 4, { samples: 4, depthBuffer: !layered, colorSpace: SRGBColorSpace, minFilter: LinearFilter, magFilter: LinearFilter });
      const camera = new OrthographicCamera(-width / 2, width / 2, height * (1 - foot), -height * foot, -50, 50), scene = new Scene();
      scene.add(art);
      this.live = { scene, camera, target };
      map = target.texture;
    } else if (art instanceof Texture) map = art;
    else {
      map = this.made = new CanvasTexture(art as HTMLCanvasElement);
      map.colorSpace = SRGBColorSpace;
      map.minFilter = LinearMipmapLinearFilter;
      map.anisotropy = 4;
    }
    const picture = map.image as { width: number; height: number };
    this.height = height;
    this.width = width ?? height * picture.width / picture.height;
    this.foot = foot;
    this.own = {
      map: { value: map }, packed: { value: this.live ? 1 : 0 }, size: { value: new Vector2(this.width, height) }, foot: { value: foot },
      feet: { value: this.spot }, facing: { value: 1 }, soles: { value: [new Vector3(), new Vector3()] }, glow: { value: new Color('#ffffff') }, glowing: { value: 0 }, fade: { value: 1 },
    };
    // 直接輸出乘過透明度的顏色，邊緣疊在任何背景上都乾淨。
    const mix = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
    const uniforms = { ...air.uniforms, ...this.own };
    this.body = new Mesh(new PlaneGeometry(1, 1).translate(0, .5, 0), new ShaderMaterial({ uniforms, ...mix, vertexShader: bodyVertex, fragmentShader: bodyFragment }));
    this.shade = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms, ...mix, side: DoubleSide, vertexShader: shadeVertex, fragmentShader: shadeFragment }));
    this.body.scale.set(this.width, height, 1);
    // 影子的形狀在著色器裡決定，不用外框剔除。影子一定畫在所有角色下面。
    this.shade.frustumCulled = false;
    this.shade.renderOrder = 1;
    this.body.renderOrder = 2;
    this.root.add(this.shade, this.body);
    this.place(0);
  }

  /** 站到地面的 (x, z)，lift 是離地多高。z 越大越靠近鏡頭，也越晚畫、疊在前面。 */
  place(x: number, z = 0, lift = 0): this {
    this.spot.set(x, lift, z);
    this.body.position.set(x, lift - this.foot * this.height, z);
    return this;
  }
  get at(): Readonly<Vector3> { return this.spot; }

  /** 左右翻面。光的方向不會跟著翻。 */
  face(to: 'right' | 'left'): this { this.own.facing.value = to === 'right' ? 1 : -1; return this; }

  /** 整個人染上一個顏色，例如受擊閃白、蓄力發光。0 是原樣。 */
  glow(amount: number, color: string | Color = '#ffffff'): this { this.own.glowing.value = amount; this.own.glow.value.set(color); return this; }
  /** 淡出，影子一起淡。 */
  fade(amount: number): this { this.own.fade.value = amount; return this; }

  /** 每格由舞台呼叫：會動的角色先畫成一張圖。scale 是一公尺在畫面上占幾個像素。 */
  refresh(renderer: WebGLRenderer, scale: number) {
    if (!this.live) return;
    const soles = this.live.scene.children[0]?.userData.soles as readonly Sole[] | undefined;
    // z 是 1 才有這隻腳的資料。沒有資料的角色照輪廓畫，和站著時一樣。
    this.own.soles.value.forEach((spot, i) => { const sole = soles?.[i]; spot.set(sole?.x ?? 0, sole?.lift ?? 0, sole ? 1 : 0); });
    const { scene, camera, target } = this.live, tall = Math.min(1536, Math.max(64, Math.ceil(this.height * scale))), wide = Math.min(2048, Math.ceil(tall * this.width / this.height));
    // 鏡頭推近時大小一直在變，差得多才重新配置。
    const grown = tall > target.height * 1.12 || tall < target.height * .7;
    if (grown) target.setSize(wide, tall);
    if (this.still && !grown) return;
    const before = renderer.getRenderTarget(), color = renderer.getClearColor(this.clearColor), alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    // render 預設會先清空貼圖。只有關掉自動清除時才需要自己清。
    if (!renderer.autoClear || !renderer.autoClearColor || !renderer.autoClearDepth || !renderer.autoClearStencil) renderer.clear();
    renderer.render(scene, camera);
    renderer.setClearColor(color, alpha);
    renderer.setRenderTarget(before);
  }

  /** 還藏著的部分（例如巨獸平靜下來的樣子）也先備好著色器，第一次出現時才不會頓一格。 */
  warm(renderer: WebGLRenderer) {
    if (!this.live) return;
    const { scene, camera, target } = this.live, before = renderer.getRenderTarget();
    // 著色器分輸出到哪裡，所以要對著同一張圖準備。
    renderer.setRenderTarget(target); renderer.compile(scene, camera); renderer.setRenderTarget(before);
  }

  /** 離開場景時舞台會收。`art` 是別人給的貼圖或物件時不動它。 */
  dispose() {
    this.root.removeFromParent();
    for (const mesh of [this.body, this.shade]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    this.live?.target.dispose();
    this.live?.scene.clear();
    this.made?.dispose();
  }
}

const shared = `
  uniform sampler2D map; uniform float packed, foot, facing, fade; uniform vec2 size; uniform vec3 feet;
  float cover(vec2 p) { vec2 at = vec2(facing < 0. ? 1. - p.x : p.x, p.y); return texture2D(map, clamp(at, 0., 1.)).a * step(0., p.x) * step(p.x, 1.) * step(0., p.y) * step(p.y, 1.); }`;

const bodyVertex = `
  varying vec2 vUv; varying float vFar;
  void main() { vUv = uv; vec4 view = modelViewMatrix * vec4(position, 1.); vFar = -view.z; gl_Position = projectionMatrix * view; }`;
const bodyFragment = `
  varying vec2 vUv; varying float vFar; ${shared} ${airy}
  uniform vec3 key, bounce, rim, glow; uniform vec2 rimFrom; uniform float rimPower, flash, glowing;
  void main() {
    vec4 t = texture2D(map, vec2(facing < 0. ? 1. - vUv.x : vUv.x, vUv.y));
    if (t.a < .004) discard;
    vec3 c = packed > .5 ? t.rgb / t.a : t.rgb;
    // 光色，下半身再帶一點地面反光
    float up = (vUv.y - foot) * size.y;
    c *= mix(bounce, vec3(1.), smoothstep(-.1, 1.1, up)) * key;
    // 邊緣光：往光來的方向看過去，出了輪廓就是被照亮的邊。兩圈，外圈實、內圈淡。
    vec2 one = rimFrom / size;
    float near = 1. - cover(vUv + one * .030), wide = 1. - cover(vUv + one * .075);
    float edge = clamp(near * .85 + wide * .40, 0., 1.);
    // 照原本的顏色加亮，深色描邊只微微提亮，不會變成一圈白紙邊。
    c += rim * edge * rimPower * (c * 1.25 + .09);
    c = mix(c, glow, glowing);
    c = airy(c, vFar) + flash * .30 * c;
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a * fade;
  }`;

// 一片鋪在地上的四邊形，涵蓋投影和接觸陰影；每個點反推它是被角色的哪一處擋住光。
const shadeVertex = `
  uniform vec2 size, slant; uniform vec3 feet; varying vec2 vGround; varying float vFar;
  void main() {
    vec2 low = vec2(-size.x * .5, 0.), high = vec2(size.x * .5, 0.), reach = slant * size.y;
    low = min(low, low + reach) - ${margin.toFixed(1)}; high = max(high, high + reach) + ${margin.toFixed(1)};
    vGround = mix(low, high, uv);
    vec4 view = viewMatrix * vec4(feet.x + vGround.x, .015, feet.z + vGround.y, 1.);
    vFar = -view.z; gl_Position = projectionMatrix * view;
  }`;
const shadeFragment = `
  varying vec2 vGround; varying float vFar; ${shared}
  uniform vec2 slant; uniform vec3 shadeTint, soles[2]; uniform float shadow;
  /** 離地的腳：0 是踩著，1 是完全離地。 */
  float aloft(vec3 sole) { return smoothstep(.004, .03, sole.y + feet.y) * sole.z; }
  void main() {
    // 投影：z 決定被多高的地方擋住，越高越糊
    float high = vGround.y / slant.y - feet.y, soft = .02 + max(high, 0.) * .035, fall = 0.;
    vec2 at = vec2(.5 + (vGround.x - slant.x * (high + feet.y)) / size.x, foot + high / size.y);
    for (int i = -2; i <= 2; i++) fall += cover(at + vec2(float(i) * soft / size.x, float(i * i - 2) * soft * .4 / size.y));
    fall *= .2 * step(0., high) * smoothstep(size.y, size.y * .35, high);
    // 接觸陰影：把腳底附近的輪廓壓扁貼在地上，每隻腳各有一塊
    float touch = 0.;
    for (int i = -3; i <= 3; i++) touch += cover(vec2(.5 + (vGround.x + float(i) * .07) / size.x, foot + (.03 + .02 * float(i * i)) / size.y));
    touch = min(1., touch / 4.) * exp(-pow((vGround.y + .05) / .27, 2.)) / (1. + feet.y * 6.);
    // 離地的腳：輪廓只剩零碎的幾條，換成柔和的橢圓，越高越淡越小。兩隻腳都踩著時 stay 剛好是 1。
    float stay = 1e-3, all = 1e-3, halo = 0.;
    for (int i = 0; i < 2; i++) {
      float x = vGround.x - soles[i].x * facing, up = soles[i].y + feet.y, away = aloft(soles[i]), near = exp(-pow(x / .2, 2.)) * soles[i].z, small = 1. - .5 * smoothstep(0., .6, up);
      stay += near * (1. - away); all += near;
      halo += away * exp(-pow(x / (.23 * small), 2.) - pow((vGround.y + .05) / (.25 * small), 2.)) / (1. + up * 1.8);
    }
    touch = min(1., touch * stay / all + halo * .52);
    float a = clamp(fall * shadow + touch * (.46 + shadow * .7), 0., .82) * fade * smoothstep(90., 40., vFar);
    if (a < .004) discard;
    gl_FragColor = vec4(shadeTint, 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
  }`;
