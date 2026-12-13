import {
  CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, OctahedronGeometry, OrthographicCamera, Scene, WebGLRenderer,
} from 'three';

// 對齊離線示意海岸的 1400 × 840 座標。只在尺寸或出招狀態改變時重畫。
export function showBeacon(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, landscape: MediaQueryList) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new Scene();
  const camera = new OrthographicCamera(-1.6, 1.6, 1.6, -1.6, 0.1, 20);
  camera.position.set(2.5, 1.6, 7);
  camera.lookAt(0, 0, 0);
  const moon = new DirectionalLight(0xb6e9ff, 2.3);
  moon.position.set(-4, 3, 1);
  scene.add(moon, new HemisphereLight(0x83bbf5, 0x264867, 1.2));

  const tower = new Group();
  scene.add(tower);
  const slate = 0x28526e, tile = 0xb66050, stone = 0xa5c8d6;
  function tier(y: number, height: number, top: number, base: number, color: number) {
    const part = new Mesh(
      new CylinderGeometry(top, base, height, 8),
      new MeshStandardMaterial({ color, flatShading: true })
    );
    part.position.y = y;
    tower.add(part);
    return part;
  }
  tier(-1.17, 0.24, 0.34, 0.54, slate);
  tier(-0.83, 0.44, 0.212, 0.26, stone);
  tier(-0.49, 0.24, 0.186, 0.212, tile);
  tier(-0.11, 0.52, 0.13, 0.186, stone);
  tier(0.18, 0.10, 0.26, 0.18, slate);
  tier(0.25, 0.04, 0.265, 0.265, stone);
  const lantern = tier(0.42, 0.30, 0.14, 0.14, 0xffdc80);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    tier(0.42, 0.31, 0.012, 0.012, slate).position.set(0.15*Math.cos(a), 0.42, 0.15*Math.sin(a));
  }
  tier(0.69, 0.26, 0.018, 0.24, tile);
  tier(0.88, 0.17, 0.008, 0.016, stone);
  const star = new Mesh(new OctahedronGeometry(1), new MeshBasicMaterial({ color: 0xffe5a2 }));
  star.position.y = 1.03;
  tower.add(star);

  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;z-index:-1;pointer-events:none';
  document.querySelector('#sky')!.after(canvas);
  const cast = document.querySelector<HTMLButtonElement>('#cast')!;
  function draw() {
    canvas.hidden = !landscape.matches || innerWidth / innerHeight < 1.4 || context.isContextLost();
    if (canvas.hidden) return;
    const scale = Math.max(innerWidth / 1400, innerHeight / 840);
    const size = Math.round(320 * scale);
    canvas.style.top = (innerHeight - size) / 2 + 'px';
    canvas.style.left = innerWidth / 2 + 330 * scale + 'px';
    renderer.setSize(size, size);
    lantern.material.emissive.setHex(cast.disabled ? 0xcf7930 : 0xffed88);
    star.scale.set(0.055, 0.10, 0.055).multiplyScalar(cast.disabled ? 1 : 2.4);
    canvas.style.filter = cast.disabled ? 'none' : 'drop-shadow(0 0 9px #ffcf7177)';
    renderer.render(scene, camera);
  }
  new MutationObserver(draw).observe(cast, { attributes: true, attributeFilter: ['disabled'] });
  window.addEventListener('resize', draw);
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  canvas.addEventListener('webglcontextrestored', draw);
  draw();
}
