import { BackSide, Color, CylinderGeometry, Mesh, MirroredRepeatWrapping, ShaderMaterial, type Texture } from 'three';

/** 圖片涵蓋的水平角度（弧度）。高度依圖片比例換算，底邊對齊海平線。 */
const span = 1.62;

/** 天空：圍在鏡頭外的圓筒，跟著鏡頭走。左右用鏡射接續，圖片上緣再往上接純色。 */
export function sky(texture: Texture): Mesh {
  texture.wrapS = MirroredRepeatWrapping;
  const { width, height } = texture.image as { width: number; height: number };
  const mesh = new Mesh(new CylinderGeometry(500, 500, 700, 48, 1, true), new ShaderMaterial({
    uniforms: { map: { value: texture }, time: { value: 0 }, tall: { value: span * height / width }, top: { value: new Color('#5aa2f6') } },
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      uniform sampler2D map; uniform float time, tall; uniform vec3 top; varying vec3 vDir;
      void main() {
        float high = vDir.y / length(vDir.xz) / tall;
        vec2 uv = vec2(atan(vDir.x, -vDir.z) / ${span.toFixed(3)} + .5 + time * .0006, clamp(high, .004, .985));
        vec3 c = mix(texture2D(map, uv).rgb, top, smoothstep(.86, 1.25, high));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    side: BackSide, depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}
