import React from "react";
import { Pressable, Text, View } from "react-native";

import { styles } from "./styles";
import { CounterChipProps } from "./types";

/** Contador compacto em formato de pílula: rótulo, − valor +. */
export function CounterChip({ label, value, valueColor, onIncrement, onDecrement }: CounterChipProps) {
  return (
    <View style={styles.chip}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Pressable
        accessibilityLabel={`Diminuir ${label}`}
        hitSlop={4}
        onPress={onDecrement}
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
      >
        <Text style={styles.buttonText}>−</Text>
      </Pressable>
      <Text style={[styles.value, valueColor ? { color: valueColor } : null]}>{value}</Text>
      <Pressable
        accessibilityLabel={`Aumentar ${label}`}
        hitSlop={4}
        onPress={onIncrement}
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
      >
        <Text style={styles.buttonText}>+</Text>
      </Pressable>
    </View>
  );
}
