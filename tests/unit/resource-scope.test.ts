import { Texture, TextureLoader, type WebGLRenderer } from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import { ResourceScope } from '../../src/game/stage/resources';

afterEach(() => { vi.restoreAllMocks(); });
const scope = () => new ResourceScope({ capabilities: { getMaxAnisotropy: () => 4 } } as unknown as WebGLRenderer, 'full');

test('同一份貼圖只載一次；載入失敗不會記住，再要一次就重新載入', async () => {
  const load = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockRejectedValueOnce(Error('斷線')).mockImplementation(async () => new Texture());
  const mine = scope();
  await expect(mine.texture('swords/basic')).rejects.toThrow('斷線');
  const [first, second] = await Promise.all([mine.texture('swords/basic'), mine.texture('swords/basic')]);
  expect(first).toBe(second);
  expect(load).toHaveBeenCalledTimes(2);
});
