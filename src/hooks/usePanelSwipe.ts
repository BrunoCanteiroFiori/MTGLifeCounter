import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, NativeScrollEvent, NativeSyntheticEvent, PanResponder, ScrollViewInstance } from "react-native";

import { PANEL_SWIPE_SLOP, PANEL_SWIPE_THRESHOLD, SeatRotation } from "@/constants/layout";
import { toPanelAxes } from "@/utils/players";

export type PanelPage = "life" | "extras";

/** Depois de soltar a rolagem dos contadores, ela ainda anda velocidade × isto (px/ms × ms), num deslize curto. */
const SCROLL_GLIDE_MS = 250;

type DragMode = "page" | "scroll";

/**
 * Painel com duas páginas lado a lado: [contadores | vida]. Começa na vida.
 * - Na vida, arrastar em qualquer direção revela os contadores.
 * - Nos contadores, arrastar pros lados volta pra vida; pra cima/baixo rola a lista.
 * Direções são do ponto de vista de quem está de frente pro painel girado (toPanelAxes). A rolagem dos contadores é
 * feita aqui (scrollTo), não pelo navegador: num painel girado o navegador rolava na direção errada ou nem rolava.
 * O gesto só é assumido depois de PANEL_SWIPE_SLOP px, pra não roubar toques nos botões.
 */
export function usePanelSwipe(rotation: SeatRotation) {
  const [size, setSizeState] = useState({ width: 0, height: 0 });
  const [page, setPageState] = useState<PanelPage>("life");
  const translateX = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollViewInstance>(null);

  const sizeRef = useRef(size);
  const pageRef = useRef(page);
  const rotationRef = useRef(rotation);
  const modeRef = useRef<DragMode>("page");
  const scrollOffset = useRef(0);
  const scrollStart = useRef(0);

  useEffect(() => {
    sizeRef.current = size;
    rotationRef.current = rotation;
  }, [size, rotation]);

  const offsetFor = (target: PanelPage) => (target === "life" ? -sizeRef.current.width : 0);

  const animateTo = (target: PanelPage) => {
    pageRef.current = target;
    setPageState(target);
    Animated.spring(translateX, {
      toValue: offsetFor(target),
      useNativeDriver: false,
      bounciness: 4,
      speed: 18,
    }).start();
  };

  // sem animação ao medir (ou remedir) a largura: fica parado na página atual
  useEffect(() => {
    translateX.setValue(pageRef.current === "life" ? -size.width : 0);
  }, [size.width, translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, gesture) => {
          const { x, y } = toPanelAxes(gesture.dx, gesture.dy, rotationRef.current);
          if (Math.max(Math.abs(x), Math.abs(y)) <= PANEL_SWIPE_SLOP) return false;
          // na vida qualquer direção vira a página; nos contadores só pros lados (pra cima/baixo é a rolagem)
          modeRef.current = pageRef.current === "extras" && Math.abs(y) > Math.abs(x) ? "scroll" : "page";
          scrollStart.current = scrollOffset.current;
          return true;
        },
        onPanResponderMove: (_, gesture) => {
          const { x, y } = toPanelAxes(gesture.dx, gesture.dy, rotationRef.current);
          if (modeRef.current === "scroll") {
            scrollRef.current?.scrollTo({ y: Math.max(0, scrollStart.current - y), animated: false });
            return;
          }
          const { width } = sizeRef.current;
          // quanto o dedo andou no eixo principal do gesto, seja qual for o sentido
          const distance = Math.max(Math.abs(x), Math.abs(y));
          const offset = pageRef.current === "life" ? -width + distance : -distance;
          translateX.setValue(Math.min(0, Math.max(-width, offset)));
        },
        onPanResponderRelease: (_, gesture) => {
          const { x, y } = toPanelAxes(gesture.dx, gesture.dy, rotationRef.current);
          const velocity = toPanelAxes(gesture.vx, gesture.vy, rotationRef.current);
          if (modeRef.current === "scroll") {
            // deslize curto na direção do gesto, como a rolagem do sistema
            const target = Math.max(0, scrollStart.current - y - velocity.y * SCROLL_GLIDE_MS);
            scrollRef.current?.scrollTo({ y: target, animated: true });
            return;
          }
          const horizontal = Math.abs(x) >= Math.abs(y);
          const distance = horizontal ? Math.abs(x) : Math.abs(y);
          const speed = Math.abs(horizontal ? velocity.x : velocity.y);
          // limite proporcional ao lado do painel no eixo do gesto (painel deitado é largo e baixo)
          const side = horizontal ? sizeRef.current.width : sizeRef.current.height || sizeRef.current.width;
          const passed = distance > side * PANEL_SWIPE_THRESHOLD || speed > 0.5;
          if (!passed) animateTo(pageRef.current);
          else animateTo(pageRef.current === "life" ? "extras" : "life");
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
    setSize: setSizeState,
    width: size.width,
    /** ScrollView dos contadores: rolado pelo gesto do painel */
    scrollRef,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffset.current = event.nativeEvent.contentOffset.y;
    },
    showLife: () => animateTo("life"),
    showExtras: () => animateTo("extras"),
  };
}
