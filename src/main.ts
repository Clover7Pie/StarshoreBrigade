// 只有橫向畫面需要燈塔。3D 載入失敗時保留原有 SVG 海岸和所有操作。
const landscape = matchMedia('(min-aspect-ratio: 6/5) and (min-width: 600px)');
async function startCoast() {
  if (!landscape.matches) return;
  landscape.removeEventListener('change', startCoast);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  try {
    const { showBeacon } = await import('./render/beacon');
    showBeacon(canvas, context, landscape);
  } catch {
    canvas.remove();
  }
}
landscape.addEventListener('change', startCoast);
void startCoast();
