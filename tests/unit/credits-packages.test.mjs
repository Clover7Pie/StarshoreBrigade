import { expect, it } from 'vitest';
import { collectPackages } from '../../src/game/screens/credits/packages.mjs';
import listed from '../../src/game/screens/credits/packages.json';

it('製作名單的套件和鎖檔、授權檔一致；不同就重跑 node src/game/screens/credits/packages.mjs', () => {
  expect(listed).toEqual(collectPackages());
  expect(listed.every(({ name, version, license, by, url }) => name && version && license && by && url.startsWith('https://'))).toBe(true);
});
