import { GameState, ManaColor, Player } from "@/types/game";
import { HistoryEntry, HistoryTurnGroup } from "@/types/history";
import { formatMinutesSeconds } from "@/utils/formatTime";
import { shortCommanderName } from "@/utils/players";

const MANA_NAMES: Record<ManaColor, string> = {
  W: "branca",
  U: "azul",
  B: "preta",
  R: "vermelha",
  G: "verde",
  C: "incolor",
};

/** Se a variação foi boa (verde), ruim (vermelha) ou neutra pro jogador afetado. */
export type HistoryTone = "good" | "bad" | "neutral";

export interface HistoryLine {
  text: string;
  /** "+3", "−2"; null nas ações sem número */
  deltaText: string | null;
  tone: HistoryTone;
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`;
}

function fromTo(entry: HistoryEntry): string {
  return `${entry.value - entry.delta} → ${entry.value}`;
}

/** Commander de origem do dano: iniciais do dono e, se ele tem partner, o nome curto do commander. */
function commanderSourceLabel(sourceId: string, players: Player[]): string {
  const [ownerId, partner] = sourceId.split(":");
  const owner = players.find((player) => player.id === ownerId);
  if (!owner) return "?";
  const arts = owner.commanderArts ?? [];
  const index = partner ? 1 : 0;
  const hasPartner = arts.length > 1 || !!partner;
  if (!hasPartner) return owner.name;
  const art = arts[index];
  return `${owner.name} (${art ? shortCommanderName(art.cardName) : "Partner"})`;
}

/** Texto de uma linha do histórico, em português. */
export function describeHistoryEntry(entry: HistoryEntry, players: Player[]): HistoryLine {
  const deltaText = entry.delta === 0 ? null : signed(entry.delta);
  switch (entry.kind) {
    case "life":
      return { text: `Vida ${fromTo(entry)}`, deltaText, tone: entry.delta > 0 ? "good" : "bad" };
    case "commanderDamage":
      return {
        text: `Dano de commander de ${commanderSourceLabel(entry.target ?? "", players)} ${fromTo(entry)}`,
        deltaText,
        tone: entry.delta > 0 ? "bad" : "good",
      };
    case "poison":
      return { text: `Veneno ${fromTo(entry)}`, deltaText, tone: entry.delta > 0 ? "bad" : "good" };
    case "mana":
      return { text: `Mana ${MANA_NAMES[entry.target as ManaColor] ?? ""} ${fromTo(entry)}`, deltaText, tone: "neutral" };
    case "manaReset":
      return { text: "Zerou a mana", deltaText, tone: "neutral" };
    case "counterAdded":
      return { text: `Novo contador "${entry.label ?? ""}"`, deltaText: null, tone: "neutral" };
    case "counter":
      return { text: `"${entry.label ?? ""}" ${fromTo(entry)}`, deltaText, tone: "neutral" };
    case "counterRemoved":
      return { text: `Removeu o contador "${entry.label ?? ""}" (${entry.value})`, deltaText: null, tone: "neutral" };
    case "landPlayed":
      return { text: "Jogou a land do turno", deltaText: null, tone: "neutral" };
  }
}

/** Título do separador do turno: "Turno 2 · vez de AB", ou "Antes do 1º turno". */
export function describeTurnGroup(group: HistoryTurnGroup, players: Player[]): string {
  if (group.turnStartedAt === null || group.turnPlayerId === null) return "Antes do 1º turno";
  const owner = players.find((player) => player.id === group.turnPlayerId);
  return `Turno ${group.turnNumber} · vez de ${owner?.name ?? "?"}`;
}

/** Quanto tempo depois do início do turno a ação aconteceu ("01:25"); null antes do 1º turno. */
export function entryTurnTime(entry: HistoryEntry): string | null {
  if (entry.turnStartedAt === null) return null;
  return formatMinutesSeconds(Math.max(0, Math.floor((entry.createdAt - entry.turnStartedAt) / 1000)));
}

/** O grupo é o turno que está rolando agora. */
export function isCurrentTurnGroup(group: HistoryTurnGroup, state: Pick<GameState, "turnNumber" | "currentTurnPlayerId">): boolean {
  return group.turnStartedAt !== null && group.turnNumber === state.turnNumber && group.turnPlayerId === state.currentTurnPlayerId;
}
