import type { GameAction } from "@/context/gameReducer";

/** Ações em que somar é ruim pro jogador (dano de comandante e veneno tiram a vida ou levam à eliminação). */
const HARMFUL_WHEN_POSITIVE = new Set<GameAction["type"]>(["ADJUST_COMMANDER_DAMAGE", "ADJUST_POISON"]);

/** Tom do bipe de uma ação do celular: sobe quando é bom pro jogador, desce quando é ruim, neutro no resto. */
export function actionTone(action: GameAction): "up" | "down" | "neutral" {
  if (!("delta" in action) || typeof action.delta !== "number" || action.delta === 0) return "neutral";
  const good = HARMFUL_WHEN_POSITIVE.has(action.type) ? action.delta < 0 : action.delta > 0;
  return good ? "up" : "down";
}
