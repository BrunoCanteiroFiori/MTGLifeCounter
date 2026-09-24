import { useCallback, useRef, useState } from "react";

import { Player } from "@/types/game";
import { pickRandomPlayerId } from "@/utils/players";

const STEP_DELAYS = [80, 90, 100, 110, 120, 140, 160, 190, 220, 260, 310, 370, 440, 520];

/** Anima um "sorteio" cíclico entre os jogadores antes de fixar o resultado real. */
export function useFirstPlayerSpin(commit: (playerId: string) => void) {
  const [isSpinning, setIsSpinning] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const spin = useCallback(
    (players: Player[]) => {
      if (players.length === 0 || isSpinning) return;
      const target = pickRandomPlayerId(players);
      if (!target) return;

      const ids = players.map((p) => p.id);
      setIsSpinning(true);

      let step = 0;
      const tick = () => {
        if (step < STEP_DELAYS.length) {
          setHighlightId(ids[Math.floor(Math.random() * ids.length)]);
          timer.current = setTimeout(tick, STEP_DELAYS[step]);
          step++;
        } else {
          setHighlightId(target);
          commit(target);
          timer.current = setTimeout(() => setIsSpinning(false), 350);
        }
      };
      tick();
    },
    [commit, isSpinning]
  );

  return { isSpinning, highlightId, spin };
}
