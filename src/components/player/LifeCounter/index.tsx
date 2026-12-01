import React, { useState } from "react";
import { LayoutChangeEvent, Pressable, Text, View } from "react-native";

import { LifeChangeIndicator } from "@/components/player/LifeChangeIndicator";
import { LIFE_CHANGE_DISPLAY_MS, LIFE_HOLD_STEP, LIFE_TAP_STEP } from "@/constants/defaults";
import { fontSize } from "@/constants/theme";
import { useHoldRepeat } from "@/hooks/useHoldRepeat";
import { useLifeChangeIndicator } from "@/hooks/useLifeChangeIndicator";
import { calculateLifeFontSize } from "@/utils/lifeFont";
import { styles } from "./styles";
import { LifeCounterProps } from "./types";

const STEPS = { tapStep: LIFE_TAP_STEP, holdStep: LIFE_HOLD_STEP };

export function LifeCounter({ life, onIncrement, onDecrement }: LifeCounterProps) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const indicator = useLifeChangeIndicator();

  const decrement = useHoldRepeat((amount) => {
    onDecrement(amount);
    indicator.register(-amount);
  }, STEPS);
  const increment = useHoldRepeat((amount) => {
    onIncrement(amount);
    indicator.register(amount);
  }, STEPS);

  const pressHandlers = (hold: ReturnType<typeof useHoldRepeat>) => ({
    onPress: hold.onPress,
    onPressIn: () => {
      hold.onPressIn();
      indicator.onPressIn();
    },
    onPressOut: () => {
      hold.onPressOut();
      indicator.onPressOut();
    },
  });

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox({ width, height });
  };

  const text = String(life);
  const size = box
    ? calculateLifeFontSize(text, box.width, box.height, fontSize.life, fontSize.lifeMin)
    : fontSize.life;

  return (
    <View style={styles.row}>
      <Pressable style={styles.zone} {...pressHandlers(decrement)}>
        <Text style={styles.zoneText}>−</Text>
      </Pressable>

      <View style={styles.lifeBox} onLayout={handleLayout}>
        {indicator.visible ? (
          <LifeChangeIndicator
            delta={indicator.delta}
            remainingMs={indicator.remainingMs}
            totalMs={LIFE_CHANGE_DISPLAY_MS}
          />
        ) : null}
        <Text
          numberOfLines={1}
          ellipsizeMode="clip"
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          style={[styles.life, life <= 0 && styles.lifeLow, { fontSize: size, lineHeight: size }, !box && styles.hidden]}
        >
          {text}
        </Text>
      </View>

      <Pressable style={styles.zone} {...pressHandlers(increment)}>
        <Text style={styles.zoneText}>+</Text>
      </Pressable>
    </View>
  );
}
