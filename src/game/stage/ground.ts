// 把畫好的地面照定稿的鏡位投影到真正的平面上，幾個戰場的地面都這樣做。

/**
 * 著色器用：地面上的 `vAt` 從定稿鏡位（離地 eye、離原點 camera 公尺）看過去的方向，寫成一個 vec2。
 * 打倒首領時鏡頭壓低，看得到圖下緣以外的地面；那裡要把圖翻過來接著畫，停在最下緣會拉成一條一條的直紋。
 * 所以貼圖的 wrapT 要用 MirroredRepeatWrapping，取樣時也不要夾住下緣。太靠近定稿鏡頭的地方會放得太大，從 2.6 公尺起就不再放大。
 */
export const sight = (camera: number, eye: number) => `(vec2(vAt.x, -${eye.toFixed(2)}) / max(${camera.toFixed(2)} - vAt.z, 2.6))`;
