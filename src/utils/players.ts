import { EMPTY_MANA_POOL, INITIALS_MAX_LENGTH, LETHAL_COMMANDER_DAMAGE, LETHAL_POISON } from "@/constants/defaults";
import { PLAYER_COLUMN_LAYOUT, PLAYER_ROW_LAYOUT, SeatRotation } from "@/constants/layout";
import { PLAYER_COLOR_PALETTE } from "@/constants/theme";
import { Player } from "@/types/game";

export function colorForIndex(index: number): string {
  return PLAYER_COLOR_PALETTE[index % PLAYER_COLOR_PALETTE.length];
}

/** Iniciais padrão do assento (J1, J2...), usadas quando o jogador não informa as dele. */
export function defaultInitials(index: number): string {
  return `J${index + 1}`;
}

/** Iniciais em maiúsculas, sem espaços e com no máximo INITIALS_MAX_LENGTH caracteres; vazio vira o padrão do assento. */
export function normalizeInitials(text: string, index: number): string {
  const initials = text.replace(/\s+/g, "").toUpperCase().slice(0, INITIALS_MAX_LENGTH);
  return initials || defaultInitials(index);
}

const PARTNER_SOURCE_SUFFIX = ":partner";

/**
 * Chave do dano de commander em `commanderDamage`: o 1º commander usa o id do oponente (formato de sempre)
 * e o partner, `<id>:partner`. Pela regra, cada commander tem seu próprio limite de 21.
 */
export function commanderSourceId(opponentId: string, commanderIndex: number): string {
  return commanderIndex === 0 ? opponentId : `${opponentId}${PARTNER_SOURCE_SUFFIX}`;
}

/** Nome curto do commander pro bloco de dano ("Tymna the Weaver" -> "Tymna"). */
export function shortCommanderName(cardName: string): string {
  return cardName.split(/[\s,]+/)[0] || cardName;
}

export interface CommanderDamageSource {
  sourceId: string;
  /** nome curto do commander; null quando o oponente não escolheu a arte (tem só um commander) */
  label: string | null;
  damage: number;
}

/**
 * Commanders do oponente que podem causar dano a `player`: um, ou dois se ele tem partner.
 * O partner continua aparecendo se já causou dano, mesmo que a arte dele tenha sido removida.
 */
export function commanderDamageSources(player: Player, opponent: Player): CommanderDamageSource[] {
  const arts = opponent.commanderArts ?? [];
  const partnerSourceId = commanderSourceId(opponent.id, 1);
  const partnerDamage = player.commanderDamage[partnerSourceId] ?? 0;
  const hasPartner = arts.length > 1 || partnerDamage > 0;

  const sources: CommanderDamageSource[] = [
    {
      sourceId: commanderSourceId(opponent.id, 0),
      label: hasPartner && arts[0] ? shortCommanderName(arts[0].cardName) : null,
      damage: player.commanderDamage[opponent.id] ?? 0,
    },
  ];
  if (hasPartner) {
    sources.push({
      sourceId: partnerSourceId,
      label: arts[1] ? shortCommanderName(arts[1].cardName) : "Partner",
      damage: partnerDamage,
    });
  }
  return sources;
}

/** Dano de comandante recebido de um commander, já com o nome curto de quem causou (resumo do painel). */
export interface CommanderDamageSummary {
  sourceId: string;
  /** iniciais do oponente; com partner, `J2·1` e `J2·2` (um por commander) */
  name: string;
  color: string;
  damage: number;
}

/**
 * Resumo do dano de comandante separado por oponente (e por commander, com partner), só os que já causaram dano,
 * na ordem dos oponentes no sentido horário. Cada commander tem o próprio limite de 21, então não se soma.
 */
export function commanderDamageSummary(
  opponents: { name: string; color: string; commanders: CommanderDamageSource[] }[]
): CommanderDamageSummary[] {
  return opponents.flatMap((opponent) =>
    opponent.commanders
      .map((commander, index) => ({
        sourceId: commander.sourceId,
        name: opponent.commanders.length > 1 ? `${opponent.name}·${index + 1}` : opponent.name,
        color: opponent.color,
        damage: commander.damage,
      }))
      .filter((summary) => summary.damage > 0)
  );
}

/**
 * `seed` (horário da ação que criou o assento) deixa o id igual em todo aparelho que aplicar a mesma ação (sala);
 * sem ele o id leva um pedaço aleatório.
 */
export function createPlayer(index: number, initialLife: number, seed?: number): Player {
  return {
    id: seed === undefined ? `player-${index}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : `player-${index}-${seed}`,
    name: defaultInitials(index),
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

/** Eliminado com vida em 0 ou menos, 10+ marcadores de veneno, ou dano letal de comandante (21+) de um único oponente. */
export function isEliminated(player: Player): boolean {
  if (player.life <= 0) return true;
  if (player.poison >= LETHAL_POISON) return true;
  return Object.values(player.commanderDamage).some((damage) => damage >= LETHAL_COMMANDER_DAMAGE);
}

/**
 * Ordem de assento em sentido horário, espelhando o layout visual do PlayerGrid
 * (linha de cima esquerda->direita, linha de baixo direita->esquerda, como um
 * percurso pelo perímetro da mesa). Layouts em colunas (3, 5 e 6 jogadores) são
 * montados de modo que a ordem do array já é sentido horário.
 */
export function getSeatOrder(players: Player[]): Player[] {
  if (players.length <= 1 || PLAYER_COLUMN_LAYOUT[players.length]) return players;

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
 * Oponentes de `playerId` em sentido horário, começando pelo jogador sentado logo depois dele
 * e terminando no que está logo antes (o próprio jogador não entra).
 */
export function getClockwiseOpponents(players: Player[], playerId: string): Player[] {
  const seatOrder = getSeatOrder(players);
  const index = seatOrder.findIndex((p) => p.id === playerId);
  if (index < 0) return seatOrder.filter((p) => p.id !== playerId);
  return [...seatOrder.slice(index + 1), ...seatOrder.slice(0, index)];
}

/**
 * Indica se o avanço de `fromId` até `toId` (andando pela ordem de assento) passa pelo assento do
 * jogador inicial, mesmo que ele esteja eliminado e tenha sido pulado — é isso que fecha uma rodada.
 */
export function passesRoundStart(seatOrder: Player[], fromId: string, toId: string, firstPlayerId: string | null): boolean {
  if (!firstPlayerId || seatOrder.length === 0) return false;
  const startIdx = seatOrder.findIndex((p) => p.id === fromId);

  for (let step = 1; step <= seatOrder.length; step++) {
    const candidate = seatOrder[(startIdx + step) % seatOrder.length];
    if (candidate.id === firstPlayerId) return true;
    if (candidate.id === toId) return false;
  }
  return false;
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

/**
 * Rotação de cada assento (índice do array de jogadores) para o painel ficar de frente pra quem
 * está sentado naquele lado da mesa, com o aparelho deitado no centro:
 * - layouts em linhas: linha de cima 180°, linha de baixo 0°;
 * - layouts em colunas: coluna com um só jogador na ponta esquerda 90°, na ponta direita 270°;
 *   colunas com dois jogadores: o de cima 180°, o de baixo 0°.
 */
export function getSeatRotations(playerCount: number): SeatRotation[] {
  const rotations: SeatRotation[] = Array.from({ length: playerCount }, () => 0);
  const columns = PLAYER_COLUMN_LAYOUT[playerCount];

  if (columns) {
    columns.forEach((seatIndexes, columnIndex) => {
      if (seatIndexes.length === 1) {
        rotations[seatIndexes[0]] = columnIndex === 0 ? 90 : 270;
        return;
      }
      seatIndexes.forEach((seatIndex, position) => {
        rotations[seatIndex] = position === 0 ? 180 : 0;
      });
    });
    return rotations;
  }

  const rowSizes = PLAYER_ROW_LAYOUT[playerCount] ?? [playerCount];
  if (rowSizes.length < 2) return rotations;
  for (let seatIndex = 0; seatIndex < rowSizes[0]; seatIndex++) rotations[seatIndex] = 180;
  return rotations;
}

/**
 * Converte um deslocamento na tela (dx, dy) para os eixos do painel girado em `rotation` graus
 * (sentido horário): `x` é o "pra direita" e `y` o "pra baixo" de quem está de frente pro painel.
 */
export function toPanelAxes(dx: number, dy: number, rotation: SeatRotation): { x: number; y: number } {
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.round(Math.cos(radians));
  const sin = Math.round(Math.sin(radians));
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

/**
 * Posição horizontal (fração da largura da grade) do botão de busca: sempre no encontro de colunas,
 * onde só ficam cantos de painéis, longe das iniciais (que ficam no centro de cada painel).
 * Em linhas é o meio; em colunas, a divisa depois da metade das colunas (ex.: 5 jogadores = 2/3).
 */
export function getSearchFabLeft(playerCount: number): number {
  const columns = PLAYER_COLUMN_LAYOUT[playerCount];
  if (!columns) return 0.5;
  return Math.ceil(columns.length / 2) / columns.length;
}
