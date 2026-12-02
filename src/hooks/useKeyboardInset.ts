import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

/**
 * Altura (px) que o teclado virtual está cobrindo embaixo da tela, pra empurrar modais pra cima.
 * Web: compara a janela com a `visualViewport` (área realmente visível com o teclado aberto; no
 * Android com `interactive-widget=resizes-content` a própria janela já encolhe e isto dá 0).
 * Nativo: eventos do Keyboard.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (Platform.OS === "web") {
      const viewport = typeof window !== "undefined" ? window.visualViewport : null;
      if (!viewport) return;
      const update = () => setInset(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
      viewport.addEventListener("resize", update);
      viewport.addEventListener("scroll", update);
      update();
      return () => {
        viewport.removeEventListener("resize", update);
        viewport.removeEventListener("scroll", update);
      };
    }

    const show = Keyboard.addListener("keyboardDidShow", (event) => setInset(event.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}
