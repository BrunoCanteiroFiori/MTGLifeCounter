import { GameAction } from "@/context/gameReducer";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/constants/defaults";
import { GameState, MANA_COLORS, MAX_COMMANDERS } from "@/types/game";
import { isSeatLayoutId } from "@/utils/seatLayout";
import { TABLE_SEAT } from "@/utils/sharedRoom";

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

/** Ações sobre um painel (o celular só no dele, a tela de mesa em qualquer um), com a checagem dos campos de cada uma. */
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

/** Ações de turno: só valem vindas do celular de quem está com a vez (ou da tela de mesa). */
const TURN_ACTIONS = new Set<string>(["ADVANCE_TURN", "MARK_LAND_PLAYED"]);

/**
 * Ação sobre um painel ou de turno, de quem está no lugar `seatPlayerId` (id do jogador, ou TABLE_SEAT pra tela de
 * mesa), com valores sãos: o celular só mexe no próprio painel e só passa o turno na vez dele; a tela de mesa mexe em
 * qualquer painel e passa o turno de qualquer um.
 */
function isAllowedSeatAction(action: unknown, seatPlayerId: string | null, state: GameState): action is GameAction {
  if (!seatPlayerId || !action || typeof action !== "object") return false;
  const fields = action as Fields;
  const type = fields.type;
  if (typeof type !== "string") return false;
  const isTable = seatPlayerId === TABLE_SEAT;
  if (!isTable && !state.players.some((player) => player.id === seatPlayerId)) return false;

  if (TURN_ACTIONS.has(type)) return isTable || state.currentTurnPlayerId === seatPlayerId;
  const validate = OWN_PANEL_ACTIONS[type as GameAction["type"]];
  if (!validate || !validate(fields)) return false;
  return isTable ? state.players.some((player) => player.id === fields.playerId) : fields.playerId === seatPlayerId;
}

/** Maior vida inicial aceita vinda do celular (só pra barrar valor absurdo). */
const MAX_INITIAL_LIFE = 999;

/**
 * Ações da sala inteira que qualquer aparelho da sala pode fazer (celular mesmo antes de escolher o lugar):
 * novo jogo, sorteio do 1º jogador, o lembrete de land e os assentos (formato da mesa e troca de lugar).
 */
const ROOM_ACTIONS: Partial<Record<GameAction["type"], (fields: Fields, state: GameState) => boolean>> = {
  START_NEW_GAME: (f) =>
    Number.isInteger(f.playerCount) &&
    (f.playerCount as number) >= MIN_PLAYERS &&
    (f.playerCount as number) <= MAX_PLAYERS &&
    Number.isInteger(f.initialLife) &&
    (f.initialLife as number) > 0 &&
    (f.initialLife as number) <= MAX_INITIAL_LIFE &&
    Array.isArray(f.initials) &&
    f.initials.length <= MAX_PLAYERS &&
    f.initials.every((initials) => typeof initials === "string" && initials.length <= 20) &&
    (f.firstPlayerSpinId === undefined || isText(f.firstPlayerSpinId, 40)),
  SET_FIRST_PLAYER: (f, state) => f.playerId === null || state.players.some((player) => player.id === f.playerId),
  SET_LAND_REMINDER: (f) => typeof f.enabled === "boolean",
  SET_SEAT_LAYOUT: (f) => isSeatLayoutId(f.layout),
  SWAP_SEATS: (f, state) =>
    f.playerId !== f.otherPlayerId &&
    state.players.some((player) => player.id === f.playerId) &&
    state.players.some((player) => player.id === f.otherPlayerId),
};

/**
 * O que cada aparelho aplica das ações que vêm na sequência do servidor: as do painel e do turno conforme o lugar de
 * quem mandou (isAllowedSeatAction), mais as ações da sala inteira (ROOM_ACTIONS). Todo aparelho roda esta checagem
 * sobre o mesmo estado e a mesma sequência, então todos recusam as mesmas ações.
 */
export function isAllowedSharedAction(action: unknown, seatPlayerId: string | null, state: GameState): action is GameAction {
  if (!action || typeof action !== "object") return false;
  const fields = action as Fields;
  const validate = typeof fields.type === "string" ? ROOM_ACTIONS[fields.type as GameAction["type"]] : undefined;
  if (validate) return validate(fields, state);
  return isAllowedSeatAction(action, seatPlayerId, state);
}
