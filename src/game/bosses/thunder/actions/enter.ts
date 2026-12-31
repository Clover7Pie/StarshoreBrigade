import { air, bob, chain, crack, cry, downwash, feathers, flap, flare, gust, home, legs, pillar, ring, splash, still, tail, wings } from '../thunder';

const land = .92, call = cry(1.36, 2.3);
// 登場：雷先劈在山頂，天鵬收著翅膀從雲裡直直俯衝下來，快撞到地才猛然張開雙翅煞住，風把水氣全部吹開；停在空中仰頭長鳴。
export default air({
  name: '登場', seconds: 3.4, next: 'idle', settle: 0,
  keys: chain({
    lift: [[0, 1750], [.3, 1500], [land - .1, 40, 'fall'], [land + .1, 0, 'out'], [3.4, 0]],
    'body.r': [[0, -30], [land - .16, -26], [land + .08, 12, 'out3'], [1.3, 3], [1.5, 6, 'out'], [2.3, 5], [2.7, 0], [3.4, 0]], 'body.y': [[0, 0], [land, 30, 'in'], [land + .16, 52, 'out'], [1.3, -20], ...bob(1.3, 3.4, 2, 30, -4).map(([t, v]) => [t, v + (t > 3.3 ? 4 : 0)] as const)], 'body.x': [[0, 260], [land, 0, 'in'], [land + .2, -26, 'out'], [1.4, 10], [3.4, 0]],
    turn: [[0, 0], [land, .6], [1.3, -.4], [2.4, .2], [3.4, 0]],
  }, wings([[0, .5, -1], [land - .2, .7, -1], [land + .06, 1.3, 1, 'out3'], [1.22, -1, .9, 'out'], [1.5, 1.1, .7, 'out'], [2.3, .95, .8], [2.6, -.8, .6], [3.4, .4, -.2]]), legs([[0, -1.2, -.8], [land - .2, -1, -.6], [land + .06, 1.3, 1, 'out3'], [1.4, .2, .4], [2.3, .5, .8], [3.4, 0]]), tail([[0, .3, -1], [land - .1, .2, -1], [land + .1, -1.1, 1.2, 'out3'], [1.4, .2, .5], [2.4, .4, .6], [3.4, 0]]),
  still(call), { 'head.r': [[land - .1, 26], [land + .14, -10, 'out'], [1.34, -8]], 'jaw.r': [[1.3, 6]], 'crest.r': [[land, 12], [land + .16, -14, 'out'], [1.34, 4]], glow: [[land, 1.4, 'in'], [1.3, .3]], puff: [[land + .1, 1.4, 'out'], [1.34, -.9]] }, call, home(2.8, call, { glow: .1, 'head.r': .1 })),
  moments: [[land, 'land'], [1.5, 'launch'], [2.3, 'recover']],
  holds: [[land + .05, .06, .08]],
  effects: [
    pillar(.12, 760, 1.3, { seconds: .5 }), flare(.14, [760, 820], 1.6, { layer: 'back' }), splash(.14, 760, 1.3, { layer: 'back' }), crack(.16, 760, 2, 1.5, 994),
    ring(land, 720, 1.5), ...downwash(land, 1.6), ...downwash(land + .3, 1.1), splash(land, 300, .8, { extra: true }), splash(land + .04, 1160, .85, { flip: true, extra: true }), gust(land, [360, 900], [-620, -30], .8, { tilt: 3 }), gust(land + .04, [1080, 900], [580, -30], .8, { layer: 'back', flip: true, tilt: -3 }), ...feathers(land, [640, 640], 8, { speed: 1000, seed: 71, spread: 90, wide: 260 }),
    flare(1.5, [230, 480], 1.1), gust(1.52, [180, 420], [-620, -120], .8, { seconds: .75, tilt: 6 }), pillar(1.56, 1420, 1.1, { extra: true, flip: true }), pillar(1.72, 60, 1, { extra: true }),
  ],
});
