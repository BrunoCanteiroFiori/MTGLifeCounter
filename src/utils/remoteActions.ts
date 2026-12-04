import { GameAction } from "@/context/gameReducer";
import { GameState, MANA_COLORS, MAX_COMMANDERS } from "@/types/game";

type Fields = Record<string, unknown>;

const isText = (value: unknown, max: number) => typeof value === "string" && value.length > 0 && value.length <= max;
const isDelta = (value: unknown) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1000;

const isCommanderArt = (value: unknown) => {
  if (!value || typeof value !== "object") return false;
  const art = value as Fields;
  return (
    isText(art.cardName, 200) &&
    isText(art.artUrl, 500) &&
    String(art.artUrl).startsWith("https://") &&
    (art.artist === null || isText(art.artist, 200))
  );
};

/**
 * Ações que o celular pode mandar sobre o próprio painel, com a checagem dos campos de cada uma.
 * Novo jogo, sorteio do 1º jogador e opções ficam só na mesa.
 */
const OWN_PANEL_ACTIONS: Partial<Record<GameAction["type"], (fields: Fields) => boolean>> = {
  ADJUST_LIFE: (f) => isDelta(f.delta),
  SET_PLAYER_COLOR: (f) => isText(f.color, 32),
  SET_COMMANDER_ARTS: (f) => Array.isArray(f.arts) && f.arts.length <= MAX_COMMANDERS && f.arts.every(isCommanderArt),
  ADJUST_COMMANDER_DAMAGE: (f) => isText(f.sourceId, 120) && isDelta(f.delta),
  ADJUST_POISON: (f) => isDelta(f.delta),
  ADJUST_MANA: (f) => MANA_COLORS.includes(f.color as never) && isDelta(f.delta),
  RESET_MANA: () => true,
  ADD_CUSTOM_COUNTER: (f) => isText(f.label, 40),
  ADJUST_CUSTOM_COUNTER: (f) => isText(f.counterId, 80) && isDelta(f.delta),
  REMOVE_CUSTOM_COUNTER: (f) => isText(f.counterId, 80),
};

/** Ações de turno: só valem vindas do celular de quem está com a vez. */
const TURN_ACTIONS = new Set<string>(["ADVANCE_TURN", "MARK_LAND_PLAYED"]);

/**
 * A mesa só aplica o que vem do celular se for sobre o painel que ele escolheu (playerId da conexão)
 * e com valores sãos: o celular não mexe na vida de outro jogador nem começa um jogo novo.
 */
export function isAllowedRemoteAction(action: unknown, seatPlayerId: string | null, state: GameState): action is GameAction {
  if (!seatPlayerId || !action || typeof action !== "object") return false;
  const fields = action as Fields;
  const type = fields.type;
  if (typeof type !== "string") return false;
  if (!state.players.some((player) => player.id === seatPlayerId)) return false;

  if (TURN_ACTIONS.has(type)) return state.currentTurnPlayerId === seatPlayerId;
  const validate = OWN_PANEL_ACTIONS[type as GameAction["type"]];
  return !!validate && fields.playerId === seatPlayerId && validate(fields);
}
