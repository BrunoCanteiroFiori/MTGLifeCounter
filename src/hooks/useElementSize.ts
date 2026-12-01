import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { LayoutChangeEvent, ViewInstance } from "react-native";

import { useResponsive } from "@/hooks/useResponsive";

export interface ElementSize {
  width: number;
  height: number;
}

/**
 * Tamanho de uma View, por onLayout e também medido de novo sempre que a janela muda
 * (girar a tela, redimensionar o navegador): no web o onLayout nem sempre dispara nesses casos
 * e a medida ficava velha, quebrando os painéis girados e o swipe.
 */
export function useElementSize() {
  const ref = useRef<ViewInstance>(null);
  const [size, setSize] = useState<ElementSize | null>(null);
  const { width: windowWidth, height: windowHeight } = useResponsive();

  const update = useCallback((width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    setSize((current) => (current && current.width === width && current.height === height ? current : { width, height }));
  }, []);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => update(event.nativeEvent.layout.width, event.nativeEvent.layout.height),
    [update]
  );

  useLayoutEffect(() => {
    const measure = () => ref.current?.measure((_x, _y, width, height) => update(width, height));
    measure();
    // a grade pode terminar de se reorganizar depois deste frame
    const frame = requestAnimationFrame(measure);
    const timeout = setTimeout(measure, 250);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
    };
  }, [windowWidth, windowHeight, update]);

  return { ref, size, onLayout };
}
