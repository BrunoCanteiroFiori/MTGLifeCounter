import { useEffect, useState } from "react";

/**
 * Altura (px) que o teclado virtual está cobrindo embaixo da tela, pra empurrar modais pra cima.
 * Compara a janela com a `visualViewport` (área realmente visível com o teclado aberto; no
 * Android com `interactive-widget=resizes-content` a própria janela já encolhe e isto dá 0).
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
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
  }, []);

  return inset;
}
