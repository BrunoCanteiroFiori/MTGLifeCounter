import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, PanResponder, Platform } from "react-native";

import { PANEL_SWIPE_SLOP, PANEL_SWIPE_THRESHOLD, SeatRotation } from "@/constants/layout";
import { toPanelAxes } from "@/utils/players";

export type PanelPage = "life" | "extras";

/**
 * Painel com duas páginas lado a lado: [contadores | vida]. Começa na vida; arrastar pra direita
 * (do ponto de vista de quem está de frente pro painel girado) revela os contadores, e pra esquerda volta.
 * O gesto só é assumido depois de PANEL_SWIPE_SLOP px na horizontal, pra não roubar toques nos botões.
 */
export function usePanelSwipe(rotation: SeatRotation) {
  const [width, setWidth] = useState(0);
  const [page, setPageState] = useState<PanelPage>("life");
  const translateX = useRef(new Animated.Value(0)).current;

  const widthRef = useRef(width);
  const pageRef = useRef(page);
  const rotationRef = useRef(rotation);

  useEffect(() => {
    widthRef.current = width;
    rotationRef.current = rotation;
  }, [width, rotation]);

  const offsetFor = (target: PanelPage) => (target === "life" ? -widthRef.current : 0);

  const animateTo = (target: PanelPage) => {
    pageRef.current = target;
    setPageState(target);
    Animated.spring(translateX, {
      toValue: offsetFor(target),
      useNativeDriver: Platform.OS !== "web",
      bounciness: 4,
      speed: 18,
    }).start();
  };

  // sem animação ao medir (ou remedir) a largura: fica parado na página atual
  useEffect(() => {
    translateX.setValue(pageRef.current === "life" ? -width : 0);
  }, [width, translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, gesture) => {
          const { x, y } = toPanelAxes(gesture.dx, gesture.dy, rotationRef.current);
          return Math.abs(x) > PANEL_SWIPE_SLOP && Math.abs(x) > Math.abs(y) * 1.5;
        },
        onPanResponderMove: (_, gesture) => {
          const { x } = toPanelAxes(gesture.dx, gesture.dy, rotationRef.current);
          const base = pageRef.current === "life" ? -widthRef.current : 0;
          translateX.setValue(Math.min(0, Math.max(-widthRef.current, base + x)));
        },
        onPanResponderRelease: (_, gesture) => {
          const { x } = toPanelAxes(gesture.dx, gesture.dy, rotationRef.current);
          const velocity = toPanelAxes(gesture.vx, gesture.vy, rotationRef.current).x;
          const passed = Math.abs(x) > widthRef.current * PANEL_SWIPE_THRESHOLD || Math.abs(velocity) > 0.5;
          if (passed && x > 0) animateTo("extras");
          else if (passed && x < 0) animateTo("life");
          else animateTo(pageRef.current);
        },
        onPanResponderTerminate: () => animateTo(pageRef.current),
        onPanResponderTerminationRequest: () => false,
      }),
    // animateTo só usa refs e o Animated.Value estável, então o responder pode ser criado uma vez
    []
  );

  return {
    page,
    translateX,
    panHandlers: panResponder.panHandlers,
    setWidth,
    width,
    showLife: () => animateTo("life"),
    showExtras: () => animateTo("extras"),
  };
}
