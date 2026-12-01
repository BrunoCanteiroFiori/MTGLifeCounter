import { GameState, MANA_COLORS, Player } from "@/types/game";

function playerTouched(player: Player, initialLife: number): boolean {
  return (
    player.life !== initialLife ||
    player.poison > 0 ||
    player.customCounters.length > 0 ||
    MANA_COLORS.some((color) => player.mana[color] > 0) ||
    Object.values(player.commanderDamage).some((damage) => damage > 0)
  );
}

/**
 * Partida em andamento: já teve sorteio/turno ou algum jogador saiu do estado inicial
 * (vida diferente da inicial, veneno, mana, dano de comandante ou contadores).
 * Usado para pedir confirmação antes de zerar tudo com um novo jogo.
 */
export function isGameInProgress(state: GameState): boolean {
  if (state.firstPlayerId || state.currentTurnPlayerId) return true;
  return state.players.some((player) => playerTouched(player, state.config.initialLife));
}
