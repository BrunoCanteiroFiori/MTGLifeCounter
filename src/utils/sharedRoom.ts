import type { GameAction } from "@/context/gameReducer";
import type { GameState } from "@/types/game";
import type { SharedOp } from "@/types/sync";

// Só imports de tipo: o arquivo roda direto no Node nos testes (tests/sharedRoom.test.mjs).

/** O gameReducer (injetado pra este arquivo não depender do resto do app). */
export type ApplyAction = (state: GameState, action: GameAction) => GameState;
/** Quem pode o quê na sala sem mesa (isAllowedSharedAction). */
export type CanApply = (action: unknown, seatPlayerId: string | null, state: GameState) => action is GameAction;

/** Estado confirmado de uma sala sem mesa: o estado depois da ação `n` da sequência do servidor. */
export interface SharedBase {
  n: number;
  state: GameState;
}

/**
 * Aplica uma ação da sequência do servidor. Ação não permitida (outro painel, turno de outro, campos ruins) é pulada,
 * e todo celular pula a mesma. A ação vai com o horário do servidor (`at`): cronômetro, histórico e ids novos saem
 * iguais em todos os aparelhos. Toda ação da sala sem mesa vem de um celular (📱 no histórico).
 */
export function applySharedOp(state: GameState, op: SharedOp, apply: ApplyAction, canApply: CanApply): GameState {
  const action = op.action;
  if (!canApply(action, op.playerId, state)) return state;
  return apply(state, { ...action, fromPhone: true, at: op.at });
}

/** Foto do servidor + as ações depois dela, na ordem. */
export function replaySharedOps(base: SharedBase, ops: SharedOp[], apply: ApplyAction, canApply: CanApply): SharedBase {
  let current = base;
  for (const op of ops) {
    if (op.n <= current.n) continue;
    current = { n: op.n, state: applySharedOp(current.state, op, apply, canApply) };
  }
  return current;
}

/**
 * Próxima ação da sequência: "apply" se é a seguinte, "skip" se já foi aplicada (repetida),
 * "gap" se faltou alguma no meio (conexão caiu): aí o celular pede tudo de novo ao servidor.
 */
export function nextOpStep(base: SharedBase, op: SharedOp): "apply" | "skip" | "gap" {
  if (op.n <= base.n) return "skip";
  return op.n === base.n + 1 ? "apply" : "gap";
}
