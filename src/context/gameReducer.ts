import {
  DEFAULT_CONFIG,
  EMPTY_MANA_POOL,
  FIRST_PLAYER_SPIN_TOTAL_MS,
  HISTORY_MAX_ENTRIES,
  HISTORY_MERGE_WINDOW_MS,
} from "@/constants/defaults";
import { CommanderArt, GameState, MAX_COMMANDERS, ManaColor } from "@/types/game";
import { SeatLayoutId, keepClockwiseOrder, resolveSeatGrid } from "@/utils/seatLayout";
import { spinWinnerIndex } from "@/utils/firstPlayerSpin";
import { recordHistory } from "@/utils/history";
import {
  createPlayer,
  createPlayers,
  getSeatOrder,
  nextActivePlayerId,
  normalizeInitials,
  passesRoundStart,
} from "@/utils/players";

type GameActionBody =
  /** com `firstPlayerSpinId`, já sorteia o 1º jogador entre todos os assentos (com a animação em todo aparelho) */
  | { type: "START_NEW_GAME"; playerCount: number; initialLife: number; initials: string[]; firstPlayerSpinId?: string }
  /** tela de mesa saiu da sala: segue como contador local a partir do último estado da sala (com o histórico) */
  | { type: "RESTORE_GAME"; state: GameState }
  | { type: "SET_PLAYER_COLOR"; playerId: string; color: string }
  | { type: "SET_COMMANDER_ARTS"; playerId: string; arts: CommanderArt[] }
  | { type: "RESTORE_COMMANDER_ARTS"; artsBySeat: CommanderArt[][] }
  | { type: "SET_FIRST_PLAYER"; playerId: string | null }
  | { type: "ADVANCE_TURN" }
  | { type: "SET_LAND_REMINDER"; enabled: boolean }
  /** formato da mesa (com cabeceira ou dois lados), da sala inteira; não mexe na partida */
  | { type: "SET_SEAT_LAYOUT"; layout: SeatLayoutId }
  /** troca dois jogadores de lugar na mesa (cada um leva o próprio painel: vida, cor, contadores...) */
  | { type: "SWAP_SEATS"; playerId: string; otherPlayerId: string }
  | { type: "MARK_LAND_PLAYED" }
  | { type: "ADJUST_LIFE"; playerId: string; delta: number }
  | { type: "ADJUST_COMMANDER_DAMAGE"; playerId: string; sourceId: string; delta: number }
  | { type: "ADJUST_POISON"; playerId: string; delta: number }
  | { type: "ADJUST_MANA"; playerId: string; color: ManaColor; delta: number }
  | { type: "RESET_MANA"; playerId: string }
  | { type: "ADD_CUSTOM_COUNTER"; playerId: string; label: string }
  | { type: "ADJUST_CUSTOM_COUNTER"; playerId: string; counterId: string; delta: number }
  | { type: "REMOVE_CUSTOM_COUNTER"; playerId: string; counterId: string };

/**
 * Ação do jogo. `fromPhone` marca as ações que vieram do celular de um jogador (só aparece no histórico).
 * `at` é o horário da ação: na sala o servidor carimba cada ação, e todos os aparelhos aplicam a mesma ação com
 * o mesmo horário e chegam no mesmo estado (cronômetro, histórico e ids novos). Sem `at` vale o relógio deste aparelho.
 */
export type GameAction = GameActionBody & { fromPhone?: boolean; at?: number };

export const initialGameState: GameState = {
  config: DEFAULT_CONFIG,
  players: createPlayers(DEFAULT_CONFIG.playerCount, DEFAULT_CONFIG.initialLife),
  firstPlayerId: null,
  firstPlayerSpin: null,
  currentTurnPlayerId: null,
  turnStartedAt: null,
  turnNumber: 0,
  landPlayed: false,
  history: [],
};

function mapPlayer(state: GameState, playerId: string, fn: (p: GameState["players"][number]) => GameState["players"][number]): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === playerId ? fn(p) : p)),
  };
}

function resizePlayers(players: GameState["players"], count: number, initialLife: number, now: number): GameState["players"] {
  if (count === players.length) return players;
  if (count < players.length) return players.slice(0, count);

  const extra = Array.from({ length: count - players.length }, (_, i) =>
    createPlayer(players.length + i, initialLife, now)
  );
  return [...players, ...extra];
}

/**
 * Novo jogo já com o 1º jogador sorteado entre todos os assentos: quem ganha sai do id do sorteio (igual em todo
 * aparelho) e o turno dele (com o cronômetro) só começa quando a animação do sorteio termina.
 */
function startWithFirstPlayerSpin(state: GameState, spinId: string, now: number): GameState {
  const candidateIds = state.players.map((player) => player.id);
  const winnerId = candidateIds[spinWinnerIndex(spinId, candidateIds.length)];
  if (!winnerId) return state;
  return {
    ...state,
    firstPlayerId: winnerId,
    firstPlayerSpin: { id: spinId, candidateIds },
    currentTurnPlayerId: winnerId,
    turnStartedAt: now + FIRST_PLAYER_SPIN_TOTAL_MS,
    turnNumber: 1,
    landPlayed: false,
  };
}

/** Aplica a ação e registra no histórico o que ela mudou (ver recordHistory). */
export function gameReducer(state: GameState, action: GameAction): GameState {
  const now = action.at ?? Date.now();
  return recordHistory(state, applyAction(state, action, now), action, now, {
    mergeWindowMs: HISTORY_MERGE_WINDOW_MS,
    maxEntries: HISTORY_MAX_ENTRIES,
  });
}

function applyAction(state: GameState, action: GameAction, now: number): GameState {
  switch (action.type) {
    case "START_NEW_GAME": {
      // ajusta os assentos, aplica as iniciais e zera a partida (quem continua mantém id e cor)
      const players = resizePlayers(state.players, action.playerCount, action.initialLife, now).map((p, index) => ({
        ...p,
        name: normalizeInitials(action.initials[index] ?? "", index),
        life: action.initialLife,
        poison: 0,
        mana: { ...EMPTY_MANA_POOL },
        commanderDamage: {},
        customCounters: [],
      }));
      const fresh: GameState = {
        // opções (ex: lembrete de land) não são da partida: continuam valendo no jogo novo
        config: { ...state.config, playerCount: action.playerCount, initialLife: action.initialLife },
        players,
        firstPlayerId: null,
        firstPlayerSpin: null,
        currentTurnPlayerId: null,
        turnStartedAt: null,
        turnNumber: 0,
        landPlayed: false,
        history: [],
      };
      return action.firstPlayerSpinId ? startWithFirstPlayerSpin(fresh, action.firstPlayerSpinId, now) : fresh;
    }

    case "RESTORE_GAME":
      return action.state;

    case "SET_PLAYER_COLOR":
      return mapPlayer(state, action.playerId, (p) => ({ ...p, color: action.color }));

    case "SET_COMMANDER_ARTS":
      return mapPlayer(state, action.playerId, (p) => ({ ...p, commanderArts: action.arts.slice(0, MAX_COMMANDERS) }));

    case "RESTORE_COMMANDER_ARTS": {
      // só preenche assento que nunca teve arte definida; escolha (ou remoção) feita na sessão prevalece
      let changed = false;
      const players = state.players.map((p, index) => {
        const saved = action.artsBySeat[index];
        if (p.commanderArts !== undefined || !saved || saved.length === 0) return p;
        changed = true;
        return { ...p, commanderArts: saved.slice(0, MAX_COMMANDERS) };
      });
      return changed ? { ...state, players } : state;
    }

    case "SET_FIRST_PLAYER":
      // definir o 1º jogador já inicia o turno (e o timer) nele, sentido horário a partir daqui
      return action.playerId
        ? {
            ...state,
            firstPlayerId: action.playerId,
            firstPlayerSpin: null,
            currentTurnPlayerId: action.playerId,
            turnStartedAt: now,
            turnNumber: 1,
            landPlayed: false,
          }
        : { ...state, firstPlayerId: null, firstPlayerSpin: null };

    case "ADVANCE_TURN": {
      if (state.players.length === 0 || !state.currentTurnPlayerId) return state;
      const seatOrder = getSeatOrder(state.players, state.config.seatLayout);
      const nextPlayerId = nextActivePlayerId(seatOrder, state.currentTurnPlayerId);
      if (!nextPlayerId) return state; // todos eliminados, nada pra avançar
      // turno só incrementa quando a rodada dá a volta completa e passa pelo assento do jogador inicial (mesmo eliminado)
      const turnNumber = passesRoundStart(seatOrder, state.currentTurnPlayerId, nextPlayerId, state.firstPlayerId)
        ? state.turnNumber + 1
        : state.turnNumber;
      return {
        ...state,
        currentTurnPlayerId: nextPlayerId,
        turnStartedAt: now,
        turnNumber,
        landPlayed: false,
      };
    }

    case "SET_LAND_REMINDER":
      return state.config.landReminderEnabled === action.enabled
        ? state
        : { ...state, config: { ...state.config, landReminderEnabled: action.enabled } };

    case "SET_SEAT_LAYOUT": {
      if (state.config.seatLayout === action.layout) return state;
      // as pessoas continuam sentadas na mesma volta: os painéis mudam de posição mantendo a ordem horária (e os turnos)
      const count = state.players.length;
      const players = keepClockwiseOrder(
        state.players,
        resolveSeatGrid(count, state.config.seatLayout),
        resolveSeatGrid(count, action.layout)
      );
      return { ...state, players, config: { ...state.config, seatLayout: action.layout } };
    }

    case "SWAP_SEATS": {
      const from = state.players.findIndex((p) => p.id === action.playerId);
      const to = state.players.findIndex((p) => p.id === action.otherPlayerId);
      if (from < 0 || to < 0 || from === to) return state;
      const players = [...state.players];
      [players[from], players[to]] = [players[to], players[from]];
      return { ...state, players };
    }

    case "MARK_LAND_PLAYED":
      // só faz sentido com turno rolando; desmarca sozinho no próximo ADVANCE_TURN
      return state.currentTurnPlayerId && !state.landPlayed ? { ...state, landPlayed: true } : state;

    case "ADJUST_LIFE":
      return mapPlayer(state, action.playerId, (p) => ({ ...p, life: p.life + action.delta }));

    case "ADJUST_COMMANDER_DAMAGE":
      return mapPlayer(state, action.playerId, (p) => {
        const current = p.commanderDamage[action.sourceId] ?? 0;
        const next = Math.max(0, current + action.delta);
        return {
          ...p,
          life: p.life - action.delta,
          commanderDamage: { ...p.commanderDamage, [action.sourceId]: next },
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
        mana: { ...EMPTY_MANA_POOL },
      }));

    case "ADD_CUSTOM_COUNTER":
      return mapPlayer(state, action.playerId, (p) => ({
        ...p,
        customCounters: [
          ...p.customCounters,
          { id: `counter-${now}`, label: action.label, value: 0 },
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
