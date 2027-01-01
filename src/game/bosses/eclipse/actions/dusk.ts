import { walk } from '../../moves';
import { blast, crack, dust, embers, eyes, flame, flare, floor, gather, impact, leap, mane, mist, ring, rubble, slash, tail, target, wave, wolf } from '../wolf';

const go = .74, hit = .94;
// 暮色降臨：壓低身體、屁股翹起來，影子往爪子底下聚；整隻撲出去，一爪從上往下撕開，爪痕後面拖著一整道黑焰，再一躍退回原位。
export default wolf({
  name: '暮色降臨', seconds: 2.6, next: 'idle',
  parts: [{
    'body.x': [[0, 0], [.4, 70, 'out'], [.6, 84], [hit - .02, -300, 'in'], [1.2, -286], [1.32, -270], [1.67, 16, 'io'], [1.9, 10], [2.6, 0]], 'body.y': [[0, 0], [.38, 60], [.54, 66], [go + .05, -58, 'out'], [hit, 26, 'in'], [1.04, 44, 'out'], [1.24, 34], [1.33, 48], [1.49, -56, 'out'], [1.69, 44, 'in'], [1.96, -4], [2.6, 0]],
    'body.r': [[0, 0], [.4, -5], [.62, -6], [go + .04, 4, 'out'], [hit, -5, 'in'], [1.3, -3], [1.6, 3], [1.82, -1.4], [2.1, .4], [2.6, 0]], 'body.sx': [[0, 1], [.6, .98], [go + .08, 1.05, 'out'], [hit + .04, .985, 'in'], [1.3, 1], [2.6, 1]], 'body.sy': [[0, 1], [.6, .95], [go + .08, 1, 'out'], [hit + .05, .95], [1.3, 1], [1.82, .96], [2.1, 1]],
    turn: [[0, 0], [.5, .8], [hit, -1.1, 'in'], [1.4, -.3], [2, 0]], nod: [[0, 0], [.5, 1], [go + .06, -.8], [hit, 1.2, 'in'], [2, 0]], puff: [[0, 0], [.5, 1.2], [hit, -1.2, 'in'], [2, .4], [2.6, 0]],
    'neck.r': [[0, 0], [.5, 7], [go + .06, 4], [hit, -8, 'in'], [1.35, -4], [2, 0]], 'head.r': [[0, 0], [.42, -9], [.62, -11], [go + .06, 9, 'out'], [hit + .02, -11, 'in'], [1.3, -4], [1.7, 4], [2.1, -2], [2.6, 0]], 'jaw.r': [[0, 0], [.5, 5], [go + .06, -15, 'out'], [1.3, -11], [1.8, 3], [2.6, 0]], 'chest.r': [[0, 0], [.5, -4], [go + .08, 9, 'out'], [hit + .08, -7], [1.3, 0]],
    glow: [[0, 0], [.6, .9], [hit, 1.6, 'in'], [1.4, .2], [2.6, 0]],
    'near-front.x': [[0, 0], [.55, 0], [go, 60, 'out'], [hit, -292, 'in3'], [1.35, -292], [1.65, 0]], 'near-front.y': [[0, 0], [.55, 0], [go, -230, 'out'], [go + .07, -300, 'out'], [hit, 0, 'in3'], [1.34, 0], [1.5, -110, 'out'], [1.67, 0, 'in']],
  }, Object.fromEntries(Object.entries(leap([[.6, hit - .01, -290, 120], [1.33, 1.65, 0, 110]], 2.6, walk)).filter(([name]) => !name.startsWith('near-front'))), eyes([[0, 1], [.45, .55], [.66, .5], [go + .04, 1.2, 'out'], [2, 1]]), tail([[0, 0, 0], [.4, .9, .7], [.62, 1.1, .4], [hit, -.6, -.7, 'in'], [1.1, .7, .9, 'out'], [1.5, .1, 0], [1.8, .8, .6], [2.1, -.2, -.2], [2.6, 0, 0]]), mane([[0, 0], [.5, -.6], [go + .1, 1.8, 'out'], [hit + .06, -.8], [1.2, .9], [1.8, 1.2], [2.1, -.2], [2.6, 0]])],
  moments: [[go, 'launch'], [hit, 'hit'], [1.4, 'recover']],
  holds: [[hit + .004, .1, .05]],
  effects: [
    ...gather(.12, 'claw', 9, 380, .4, .035), ring(.5, 520, .7, { extra: true }), ...embers(.2, [520, 900], 5, { wide: 200, high: 40, rise: -360, size: .4, seed: 4 }), dust(.68, 1000, 1, 1, floor),
    slash(hit - .06, [target + 330, 640], 1.9, { tilt: -14 }), slash(hit, [target + 130, 740], 1.7, { tilt: 4 }), slash(hit + .07, [target + 260, 560], 1.3, { tilt: -30, extra: true }),
    wave(hit - .02, target + 420, -420, 1.15, { layer: 'front', seconds: .8 }), wave(hit + .05, target + 520, -380, .9, { seconds: .8, extra: true }), blast(hit + .01, [target + 90, 760], 1.15), flare(hit, [target + 120, 760], 1.5), flame(hit + .04, target + 60, 1.2, { layer: 'front', seconds: .6 }), ...impact(hit, [target + 150, 960], .9, { flat: .26, star: false }), crack(hit, target + 260, 1.4, 1.2, floor + 6),
    ...rubble(hit, [target + 160, 940], 6, { speed: 1150, size: .5, toward: -16, spread: 60, seed: 21 }), ...embers(hit + .02, [target + 160, 760], 8, { wide: 240, high: 120, wind: -320, rise: -420, seconds: .8, size: .5, seed: 22, gap: .015 }), mist(hit + .04, [target + 260, 960], .9, { drift: -90 }), ...[1.68].flatMap(at => [dust(at, 260, -1, .8, floor), dust(at, 1080, 1, .8, floor)]),
  ],
});
