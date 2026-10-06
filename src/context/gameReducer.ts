import { DEFAULT_CONFIG } from "@/constants/defaults";
import { GameState, ManaColor } from "@/types/game";
import { createPlayer, createPlayers, getSeatOrder, nextActivePlayerId, passesRoundStart } from "@/utils/players";

export type GameAction =
  | { type: "SET_PLAYER_COUNT"; count: number }
  | { type: "SET_INITIAL_LIFE"; life: number }
  | { type: "SET_PLAYER_COLOR"; playerId: string; color: string }
  | { type: "SET_FIRST_PLAYER"; playerId: string | null }
  | { type: "ADVANCE_TURN" }
  | { type: "RESET_GAME" }
  | { type: "RENAME_PLAYER"; playerId: string; name: string }
  | { type: "ADJUST_LIFE"; playerId: string; delta: number }
  | { type: "ADJUST_COMMANDER_DAMAGE"; playerId: string; fromPlayerId: string; delta: number }
  | { type: "ADJUST_POISON"; playerId: string; delta: number }
  | { type: "ADJUST_MANA"; playerId: string; color: ManaColor; delta: number }
  | { type: "RESET_MANA"; playerId: string }
  | { type: "ADD_CUSTOM_COUNTER"; playerId: string; label: string }
  | { type: "ADJUST_CUSTOM_COUNTER"; playerId: string; counterId: string; delta: number }
  | { type: "REMOVE_CUSTOM_COUNTER"; playerId: string; counterId: string };

export const initialGameState: GameState = {
  config: DEFAULT_CONFIG,
  players: createPlayers(DEFAULT_CONFIG.playerCount, DEFAULT_CONFIG.initialLife),
  firstPlayerId: null,
  currentTurnPlayerId: null,
  turnStartedAt: null,
  turnNumber: 0,
};

function mapPlayer(state: GameState, playerId: string, fn: (p: GameState["players"][number]) => GameState["players"][number]): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === playerId ? fn(p) : p)),
  };
}

function resizePlayers(players: GameState["players"], count: number, initialLife: number): GameState["players"] {
  if (count === players.length) return players;
  if (count < players.length) return players.slice(0, count);

  const extra = Array.from({ length: count - players.length }, (_, i) =>
    createPlayer(players.length + i, initialLife)
  );
  return [...players, ...extra];
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "SET_PLAYER_COUNT": {
      const players = resizePlayers(state.players, action.count, state.config.initialLife);
      const firstPlayerId = players.some((p) => p.id === state.firstPlayerId) ? state.firstPlayerId : null;
      const currentTurnPlayerId = players.some((p) => p.id === state.currentTurnPlayerId)
        ? state.currentTurnPlayerId
        : null;
      return {
        ...state,
        config: { ...state.config, playerCount: action.count },
        players,
        firstPlayerId,
        currentTurnPlayerId,
      };
    }

    case "SET_INITIAL_LIFE":
      return {
        ...state,
        config: { ...state.config, initialLife: action.life },
        players: state.players.map((p) => ({ ...p, life: action.life })),
      };

    case "SET_PLAYER_COLOR":
      return mapPlayer(state, action.playerId, (p) => ({ ...p, color: action.color }));

    case "SET_FIRST_PLAYER":
      // sortear o 1º jogador já inicia o turno (e o timer) nele, sentido horário a partir daqui
      return action.playerId
        ? {
            ...state,
            firstPlayerId: action.playerId,
            currentTurnPlayerId: action.playerId,
            turnStartedAt: Date.now(),
            turnNumber: 1,
          }
        : { ...state, firstPlayerId: null };

    case "ADVANCE_TURN": {
      if (state.players.length === 0 || !state.currentTurnPlayerId) return state;
      const seatOrder = getSeatOrder(state.players);
      const nextPlayerId = nextActivePlayerId(seatOrder, state.currentTurnPlayerId);
      if (!nextPlayerId) return state; // todos eliminados, nada pra avançar
      // turno só incrementa quando a rodada dá a volta completa e passa pelo assento do jogador inicial (mesmo eliminado)
      const turnNumber = passesRoundStart(seatOrder, state.currentTurnPlayerId, nextPlayerId, state.firstPlayerId)
        ? state.turnNumber + 1
        : state.turnNumber;
      return {
        ...state,
        currentTurnPlayerId: nextPlayerId,
        turnStartedAt: Date.now(),
        turnNumber,
      };
    }

    case "RESET_GAME":
      return {
        ...state,
        players: state.players.map((p) => ({
          ...p,
          life: state.config.initialLife,
          poison: 0,
          mana: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
          commanderDamage: {},
          customCounters: [],
        })),
        firstPlayerId: null,
        currentTurnPlayerId: null,
        turnStartedAt: null,
        turnNumber: 0,
      };

    case "RENAME_PLAYER":
      return mapPlayer(state, action.playerId, (p) => ({ ...p, name: action.name }));

    case "ADJUST_LIFE":
      return mapPlayer(state, action.playerId, (p) => ({ ...p, life: p.life + action.delta }));

    case "ADJUST_COMMANDER_DAMAGE":
      return mapPlayer(state, action.playerId, (p) => {
        const current = p.commanderDamage[action.fromPlayerId] ?? 0;
        const next = Math.max(0, current + action.delta);
        return {
          ...p,
          life: p.life - action.delta,
          commanderDamage: { ...p.commanderDamage, [action.fromPlayerId]: next },
        };
      });

    case "ADJUST_POISON":
      return mapPlayer(state, action.playerId, (p) => ({
        ...p,
        poison: Math.max(0, p.poison + action.delta),
      }));

    case "ADJUST_MANA":
      return mapPlayer(state, action.playerId, (p) => ({
        ...p,
        mana: { ...p.mana, [action.color]: Math.max(0, p.mana[action.color] + action.delta) },
      }));

    case "RESET_MANA":
      return mapPlayer(state, action.playerId, (p) => ({
        ...p,
        mana: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
      }));

    case "ADD_CUSTOM_COUNTER":
      return mapPlayer(state, action.playerId, (p) => ({
        ...p,
        customCounters: [
          ...p.customCounters,
          { id: `counter-${Date.now()}`, label: action.label, value: 0 },
        ],
      }));

    case "ADJUST_CUSTOM_COUNTER":
      return mapPlayer(state, action.playerId, (p) => ({
        ...p,
        customCounters: p.customCounters.map((c) =>
          c.id === action.counterId ? { ...c, value: c.value + action.delta } : c
        ),
      }));

    case "REMOVE_CUSTOM_COUNTER":
      return mapPlayer(state, action.playerId, (p) => ({
        ...p,
        customCounters: p.customCounters.filter((c) => c.id !== action.counterId),
      }));

    default:
      return state;
  }
}
