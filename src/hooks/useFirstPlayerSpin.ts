import { useEffect, useRef, useState } from "react";

import { FIRST_PLAYER_SPIN_SETTLE_MS, FIRST_PLAYER_SPIN_STEP_DELAYS } from "@/constants/defaults";
import { GameState } from "@/types/game";
import { spinFrames } from "@/utils/firstPlayerSpin";

/** Sorteio que terminou há mais que isso (ex: aparelho entrou depois) não é animado. */
const LATE_SPIN_TOLERANCE_MS = 1500;

/**
 * Anima o sorteio do 1º jogador (feito na tela de novo jogo) quando um sorteio novo chega no estado, venha de onde
 * vier (este aparelho, a mesa ou outro celular da sala). Todos os aparelhos rodam a mesma sequência e param no
 * mesmo jogador. Só anima enquanto o sorteio é recente: ainda no 1º turno do sorteado e terminando há no máximo
 * LATE_SPIN_TOLERANCE_MS (quem entra na sala ou recarrega depois não vê de novo). `state` null = ainda carregando.
 */
export function useFirstPlayerSpin(state: GameState | null) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const seenId = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const spin = state?.firstPlayerSpin ?? null;
  const spinId = spin?.id ?? null;
  const winnerId = state?.firstPlayerId ?? null;
  // fim da animação no relógio deste aparelho (o turno do sorteado começa nela)
  const endsAt = state?.turnStartedAt ?? null;

  useEffect(() => {
    if (!state) return;
    if (spinId === seenId.current) return;
    seenId.current = spinId;

    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    // o turno do sorteado começa no fim da animação: passou o turno, ou terminou faz tempo, não é mais novidade
    const stillFirstTurn = state.turnNumber === 1 && state.currentTurnPlayerId === winnerId;
    const tooLate = !stillFirstTurn || endsAt === null || Date.now() - endsAt > LATE_SPIN_TOLERANCE_MS;
    if (!spin || !winnerId || tooLate) {
      setIsSpinning(false);
      setHighlightId(null);
      return;
    }

    const frames = spinFrames(spin, winnerId, FIRST_PLAYER_SPIN_STEP_DELAYS);
    setIsSpinning(true);
    let index = 0;
    const tick = () => {
      const frame = frames[index];
      setHighlightId(frame.playerId);
      index++;
      if (index < frames.length) {
        timer.current = setTimeout(tick, frame.delayMs);
      } else {
        timer.current = setTimeout(() => {
          setIsSpinning(false);
          setHighlightId(null);
        }, FIRST_PLAYER_SPIN_SETTLE_MS);
      }
    };
    tick();
    // spin/winnerId/endsAt mudam junto com o id do sorteio; só um id novo dispara a animação
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinId, state === null]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  return { isSpinning, highlightId };
}
