import { useCallback, useEffect, useRef, useState } from "react";

import { LIFE_CHANGE_DISPLAY_MS, LIFE_CHANGE_TICK_MS } from "@/constants/defaults";

interface IndicatorState {
  /** Variação acumulada de vida. */
  delta: number;
  /** Quando o indicador some; null enquanto não há contagem em andamento (sem variação ou botão pressionado). */
  expiresAt: number | null;
}

const IDLE: IndicatorState = { delta: 0, expiresAt: null };

/**
 * Acumula a variação de vida feita pelos botões e a mantém visível por `LIFE_CHANGE_DISPLAY_MS` depois que o
 * botão é solto. Nova interação dentro desse prazo reaproveita o valor (soma) e reinicia a contagem; passado o
 * prazo, zera e o próximo evento começa do zero. Com o botão pressionado a contagem fica parada.
 */
export function useLifeChangeIndicator() {
  const [state, setState] = useState<IndicatorState>(IDLE);
  const [now, setNow] = useState(() => Date.now());
  const pressedRef = useRef(false);

  const register = useCallback((amount: number) => {
    setState((prev) => ({
      delta: prev.delta + amount,
      expiresAt: pressedRef.current ? null : Date.now() + LIFE_CHANGE_DISPLAY_MS,
    }));
  }, []);

  const onPressIn = useCallback(() => {
    pressedRef.current = true;
    setState((prev) => (prev.expiresAt === null ? prev : { ...prev, expiresAt: null }));
  }, []);

  const onPressOut = useCallback(() => {
    pressedRef.current = false;
    // sem variação ainda (toque: o onPress vem depois do onPressOut e inicia a contagem via `register`)
    setState((prev) => (prev.delta === 0 ? prev : { ...prev, expiresAt: Date.now() + LIFE_CHANGE_DISPLAY_MS }));
  }, []);

  const { expiresAt } = state;
  useEffect(() => {
    if (expiresAt === null) return;
    const timer = setInterval(() => {
      const current = Date.now();
      if (current >= expiresAt) setState(IDLE);
      else setNow(current);
    }, LIFE_CHANGE_TICK_MS);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const visible = state.delta !== 0 || expiresAt !== null;
  const remainingMs = expiresAt === null ? LIFE_CHANGE_DISPLAY_MS : Math.max(0, Math.min(LIFE_CHANGE_DISPLAY_MS, expiresAt - now));

  return { visible, delta: state.delta, remainingMs, register, onPressIn, onPressOut };
}
