import React from "react";
import { Text, View } from "react-native";

import { BAR_FULL_WIDTH, styles } from "./styles";
import { LifeChangeIndicatorProps } from "./types";

export function LifeChangeIndicator({ delta, remainingMs, totalMs, style }: LifeChangeIndicatorProps) {
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const secondsLeft = Math.ceil(remainingMs / 1000);

  return (
    <View style={[styles.container, style]} pointerEvents="none">
      <Text numberOfLines={1} style={[styles.delta, delta > 0 && styles.gain, delta < 0 && styles.loss]}>
        {sign}
        {Math.abs(delta)}
      </Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: BAR_FULL_WIDTH * (remainingMs / totalMs) }]} />
      </View>
      <Text style={styles.seconds}>{secondsLeft}s</Text>
    </View>
  );
}
