import React from "react";
import { Pressable, Text, View } from "react-native";

import { LifeChangeIndicator } from "@/components/player/LifeChangeIndicator";
import {
  LIFE_CHANGE_INDICATOR_HEIGHT,
  LIFE_CHANGE_INDICATOR_WIDTH,
} from "@/components/player/LifeChangeIndicator/styles";
import { LIFE_CHANGE_DISPLAY_MS, LIFE_HOLD_STEP, LIFE_TAP_STEP } from "@/constants/defaults";
import { fontSize } from "@/constants/theme";
import { useElementSize } from "@/hooks/useElementSize";
import { useHoldRepeat } from "@/hooks/useHoldRepeat";
import { useLifeChangeIndicator } from "@/hooks/useLifeChangeIndicator";
import { calculateLifeFontSize, placeLifeChangeIndicator } from "@/utils/lifeFont";
import { NO_BROWSER_GESTURES } from "@/utils/webGestures";
import { styles } from "./styles";
import { LifeCounterProps } from "./types";

const STEPS = { tapStep: LIFE_TAP_STEP, holdStep: LIFE_HOLD_STEP };
// folga vertical na linha do número: com lineHeight igual à fonte, o numberOfLines=1 (overflow escondido) cortava o pé dos dígitos grandes
const LIFE_LINE_HEIGHT_RATIO = 1.15;

export function LifeCounter({ life, onIncrement, onDecrement, lockLabel }: LifeCounterProps) {
  // medido de novo ao girar a tela: com a medida velha (ex: de paisagem) o número ficava grande demais em retrato
  const { ref: boxRef, size: box, onLayout: handleLayout } = useElementSize();
  const indicator = useLifeChangeIndicator();

  // mudança recusada (vida travada pelo outro lado) não soma no indicador
  const decrement = useHoldRepeat((amount) => {
    if (onDecrement(amount) !== false) indicator.register(-amount);
  }, STEPS);
  const increment = useHoldRepeat((amount) => {
    if (onIncrement(amount) !== false) indicator.register(amount);
  }, STEPS);
  const locked = !!lockLabel;

  const pressHandlers = (hold: ReturnType<typeof useHoldRepeat>) => ({
    onPress: hold.onPress,
    onLongPress: hold.onLongPress,
    onPressIn: () => {
      hold.onPressIn();
      indicator.onPressIn();
    },
    onPressOut: () => {
      hold.onPressOut();
      indicator.onPressOut();
    },
  });

  const text = String(life);
  // com o indicador de variação na tela, o número encolhe o necessário pra ele caber sem sobrepor:
  // acima do número (caixa alta) ou ao lado (caixa baixa e larga, ex: painel deitado em retrato)
  const placement =
    box && indicator.visible
      ? placeLifeChangeIndicator(
          text,
          box,
          { width: LIFE_CHANGE_INDICATOR_WIDTH, height: LIFE_CHANGE_INDICATOR_HEIGHT },
          fontSize.life,
          fontSize.lifeMin
        )
      : null;
  const size = placement
    ? placement.fontSize
    : box
      ? calculateLifeFontSize(text, box.width, box.height, fontSize.life, fontSize.lifeMin)
      : fontSize.life;

  return (
    <View style={styles.row}>
      <Pressable style={[styles.zone, locked && styles.zoneLocked, NO_BROWSER_GESTURES]} {...pressHandlers(decrement)}>
        <Text style={styles.zoneText}>−</Text>
      </Pressable>

      <View ref={boxRef} style={styles.lifeBox} onLayout={handleLayout}>
        {indicator.visible ? (
          <LifeChangeIndicator
            delta={indicator.delta}
            remainingMs={indicator.remainingMs}
            totalMs={LIFE_CHANGE_DISPLAY_MS}
            style={placement?.style}
          />
        ) : null}
        <Text
          numberOfLines={1}
          ellipsizeMode="clip"
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          style={[styles.life, life <= 0 && styles.lifeLow, { fontSize: size, lineHeight: Math.round(size * LIFE_LINE_HEIGHT_RATIO) }, !box && styles.hidden]}
        >
          {text}
        </Text>
        {lockLabel ? (
          <View style={styles.lockBadge} pointerEvents="none" accessibilityLiveRegion="polite">
            <Text style={styles.lockBadgeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              🔒 {lockLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <Pressable style={[styles.zone, locked && styles.zoneLocked, NO_BROWSER_GESTURES]} {...pressHandlers(increment)}>
        <Text style={styles.zoneText}>+</Text>
      </Pressable>
    </View>
  );
}
