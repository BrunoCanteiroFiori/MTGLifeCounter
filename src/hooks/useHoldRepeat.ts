import { useCallback, useEffect, useRef } from "react";

import { HOLD_REPEAT_INTERVAL_MS, HOLD_START_DELAY_MS } from "@/constants/defaults";

interface HoldRepeatSteps {
  tapStep: number;
  holdStep: number;
}

/**
 * Toque curto aplica `tapStep`; segurar aplica `holdStep` na hora e repete a
 * cada intervalo até soltar. Handlers prontos pra espalhar num Pressable.
 */
export function useHoldRepeat(onStep: (amount: number) => void, { tapStep, holdStep }: HoldRepeatSteps) {
  const onStepRef = useRef(onStep);
  const startTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const didHold = useRef(false);

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  const stop = useCallback(() => {
    if (startTimer.current) clearTimeout(startTimer.current);
    if (repeatTimer.current) clearInterval(repeatTimer.current);
    startTimer.current = null;
    repeatTimer.current = null;
  }, []);

  const onPressIn = useCallback(() => {
    stop();
    didHold.current = false;
    startTimer.current = setTimeout(() => {
      didHold.current = true;
      onStepRef.current(holdStep);
      repeatTimer.current = setInterval(() => onStepRef.current(holdStep), HOLD_REPEAT_INTERVAL_MS);
    }, HOLD_START_DELAY_MS);
  }, [holdStep, stop]);

  // onPress dispara após onPressOut; didHold só é zerado no próximo onPressIn
  const onPress = useCallback(() => {
    if (!didHold.current) onStepRef.current(tapStep);
  }, [tapStep]);

  useEffect(() => stop, [stop]);

  /**
   * Só existe pra o Pressable do navegador não cancelar o toque: no celular, segurar o dedo dispara o "menu de
   * contexto" do navegador, e sem onLongPress o react-native-web encerra o toque ali (onPressOut), o que parava a
   * repetição depois do primeiro passo de 10. Com ele, o menu é bloqueado e o toque segue até soltar.
   */
  const onLongPress = useCallback(() => {}, []);

  return { onPressIn, onPressOut: stop, onPress, onLongPress };
}
