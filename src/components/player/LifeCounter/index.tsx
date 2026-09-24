import React from "react";
import { Pressable, Text, View } from "react-native";

import { styles } from "./styles";
import { LifeCounterProps } from "./types";

const LONG_PRESS_STEP = 5;

export function LifeCounter({ life, onIncrement, onDecrement }: LifeCounterProps) {
  return (
    <View style={styles.row}>
      <Pressable
        style={styles.zone}
        onPress={() => onDecrement(1)}
        onLongPress={() => onDecrement(LONG_PRESS_STEP)}
      >
        <Text style={styles.zoneText}>−</Text>
      </Pressable>

      <Text style={[styles.life, life <= 0 && styles.lifeLow]}>{life}</Text>

      <Pressable
        style={styles.zone}
        onPress={() => onIncrement(1)}
        onLongPress={() => onIncrement(LONG_PRESS_STEP)}
      >
        <Text style={styles.zoneText}>+</Text>
      </Pressable>
    </View>
  );
}
