import { expect, test } from 'vitest';
import '../../docs/checks/payment.js';

const { example } = globalThis.paymentExample;

test('破浪斬換回第二格火牌後，只有第一次確認能出招', () => {
  const move = example(2, ['冰', '火', '火']);
  move.select(0);
  move.select(1);
  move.select(2);
  expect(move.state()).toMatchObject({
    ready: true, submitted: false, attack: 9, shield: 1, time: 7, self: 0,
  });

  expect(move.withdraw(1)).toBe(true);
  expect(move.state()).toMatchObject({
    slots: [0, null, 2], ready: false, attack: 7, shield: 1, time: 6,
  });
  expect(move.confirm()).toBe(false);
  expect(move.select(2)).toBe(false);
  expect(move.select(1)).toBe(true);
  expect(move.confirm()).toBe(true);

  const result = move.state();
  expect(result).toMatchObject({ submitted: true, attack: 9, shield: 1, time: 7 });
  expect(move.confirm()).toBe(false);
  expect(move.withdraw(1)).toBe(false);
  expect(move.state()).toEqual(result);
});
