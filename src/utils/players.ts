import { EMPTY_MANA_POOL, LETHAL_COMMANDER_DAMAGE } from "@/constants/defaults";
import { PLAYER_ROW_LAYOUT } from "@/constants/layout";
import { PLAYER_COLOR_PALETTE } from "@/constants/theme";
import { Player } from "@/types/game";

export function colorForIndex(index: number): string {
  return PLAYER_COLOR_PALETTE[index % PLAYER_COLOR_PALETTE.length];
}

export function createPlayer(index: number, initialLife: number): Player {
  return {
    id: `player-${index}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `Jogador ${index + 1}`,
    life: initialLife,
    color: colorForIndex(index),
    commanderDamage: {},
    poison: 0,
    mana: { ...EMPTY_MANA_POOL },
    customCounters: [],
  };
}

export function createPlayers(count: number, initialLife: number): Player[] {
  return Array.from({ length: count }, (_, i) => createPlayer(i, initialLife));
}

export function pickRandomPlayerId(players: Player[]): string | null {
  if (players.length === 0) return null;
  return players[Math.floor(Math.random() * players.length)].id;
}

/** Eliminado com vida em 0 ou menos, ou com dano letal de comandante (21+) de um único oponente. */
export function isEliminated(player: Player): boolean {
  if (player.life <= 0) return true;
  return Object.values(player.commanderDamage).some((damage) => damage >= LETHAL_COMMANDER_DAMAGE);
}

/**
 * Ordem de assento em sentido horário, espelhando o layout visual do PlayerGrid
 * (linha de cima esquerda->direita, linha de baixo direita->esquerda, como um
 * percurso pelo perímetro da mesa). Para 3 jogadores usa o layout especial do grid
 * (um à esquerda, dois à direita), que já é sentido horário na ordem do array.
 */
export function getSeatOrder(players: Player[]): Player[] {
  if (players.length <= 1 || players.length === 3) return players;

  const rowSizes = PLAYER_ROW_LAYOUT[players.length] ?? [players.length];
  if (rowSizes.length === 1) return players;

  const rows: Player[][] = [];
  let offset = 0;
  for (const size of rowSizes) {
    rows.push(players.slice(offset, offset + size));
    offset += size;
  }

  const [topRow, bottomRow] = rows;
  return [...topRow, ...[...bottomRow].reverse()];
}

/**
 * Próximo jogador não eliminado a partir de `fromId`, andando pela ordem de
 * assento (mantém o sentido horário mesmo pulando jogadores eliminados).
 * Retorna null se não sobrar ninguém apto a jogar.
 */
export function nextActivePlayerId(seatOrder: Player[], fromId: string): string | null {
  if (seatOrder.length === 0) return null;
  const startIdx = seatOrder.findIndex((p) => p.id === fromId);

  for (let step = 1; step <= seatOrder.length; step++) {
    const candidate = seatOrder[(startIdx + step) % seatOrder.length];
    if (!isEliminated(candidate)) return candidate.id;
  }
  return null;
}
