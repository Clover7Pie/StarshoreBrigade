import { type Material, type Object3D, SRGBColorSpace, Texture, TextureLoader, type WebGLRenderer } from 'three';
import { assets, assetUrl } from '../shell/catalog';

interface Disposable { dispose(): void }

/** 一個場景或畫面用到的 3D 資源。離開時整包釋放，不必逐一記得。 */
export class ResourceScope {
  private readonly owned = new Set<Disposable>();
  private readonly loading = new Map<string, Promise<Texture>>();
  private released = false;

  constructor(private readonly renderer: WebGLRenderer, private readonly size: 'full' | 'small',
    private readonly loaded: (id: string) => void = () => {}) {}

  /** 依登記代號載入貼圖，手機自動拿小的那份。同一份只載一次。 */
  texture(id: string): Promise<Texture> {
    const known = this.loading.get(id);
    if (known) return known;
    const entry = assets.get(id);
    if (!entry) return Promise.reject(Error('素材沒有登記：' + id));
    const job = new TextureLoader().loadAsync(assetUrl(entry, this.size)).then(texture => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      this.own(texture);
      this.loaded(id);
      return texture;
    });
    this.loading.set(id, job);
    // 沒載到就忘掉，下次再要才會真的重新載入。
    job.catch(() => { if (this.loading.get(id) === job) this.loading.delete(id); });
    return job;
  }

  /** 登記要一起釋放的東西。已經釋放過的範圍會立刻釋放它，載到一半就離開也不會漏。 */
  own<T extends Disposable>(item: T): T {
    if (this.released) item.dispose(); else this.owned.add(item);
    return item;
  }

  /** 先把載好的貼圖送進顯示卡，一格一張。`still` 變成 false 就停。 */
  async upload(still: () => boolean) {
    for (const item of [...this.owned]) {
      if (!still()) return;
      if (!(item instanceof Texture) || !item.image) continue;
      this.renderer.initTexture(item);
      await new Promise(requestAnimationFrame);
    }
  }

  release() {
    this.released = true;
    for (const item of this.owned) item.dispose();
    this.owned.clear();
    this.loading.clear();
  }
}

/** 釋放物件底下所有幾何與材質。貼圖由載入它的 `ResourceScope` 釋放。 */
export function disposeTree(root: Object3D) {
  root.traverse(node => {
    const { geometry, material } = node as Object3D & { geometry?: Disposable; material?: Material | Material[] };
    geometry?.dispose();
    for (const item of Array.isArray(material) ? material : material ? [material] : []) item.dispose();
  });
  root.removeFromParent();
}
