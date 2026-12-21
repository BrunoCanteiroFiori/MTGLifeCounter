import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

import { TapTone, playTapSound } from "@/utils/tapSound";

const SOUND_KEY = "mtglc:phone-tap-sound:v1";

/** Bipe dos toques no celular "controle", com a escolha de ligar/desligar guardada neste aparelho (ligado por padrão). */
export function useTapSound() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(SOUND_KEY)
      .then((value) => {
        if (value === "off") setEnabled(false);
      })
      .catch(() => undefined);
  }, []);

  const toggle = useCallback(() => {
    const next = !enabled;
    setEnabled(next);
    AsyncStorage.setItem(SOUND_KEY, next ? "on" : "off").catch(() => undefined);
    // ao ligar, já toca pra confirmar
    if (next) playTapSound("neutral");
  }, [enabled]);

  const play = useCallback((tone: TapTone) => {
    if (enabled) playTapSound(tone);
  }, [enabled]);

  return { enabled, toggle, play };
}
