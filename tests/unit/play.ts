import { type BattleCommand, type LocalBattle } from '../../src/session/local';

export function act(game: LocalBattle, action: BattleCommand['action'], ...positions: number[]) {
  const { battleId, term, player, version } = game.read();
  return game.submit({
    battleId, term, playerId: player.id, seat: player.seat, version, id: 'cmd-' + version, action,
    cards: positions.map(i => player.hand[i].id),
  });
}

export function choose(game: LocalBattle, upgrade?: BattleCommand['upgrade']) {
  const { battleId, term, player, version } = game.read();
  return game.submit({ battleId, term, playerId:player.id, seat:player.seat,
    id:'reward-'+version, version, action:upgrade ? 'choose':'reroll', upgrade, cards:[] });
}
