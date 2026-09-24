import React from "react";
import { Pressable, Text, View } from "react-native";

import { buttonSize, styles, valueFontSize } from "./styles";
import { StepperProps } from "./types";

export function Stepper({
  label,
  value,
  onIncrement,
  onDecrement,
  min,
  max,
  valueColor,
  size = "md",
}: StepperProps) {
  const atMin = min !== undefined && value <= min;
  const atMax = max !== undefined && value >= max;
  const dim = buttonSize[size];

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable
          onPress={onDecrement}
          disabled={atMin}
          style={[styles.button, { width: dim, height: dim }, atMin && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>−</Text>
        </Pressable>

        <Text
          style={[
            styles.value,
            { fontSize: valueFontSize[size], color: valueColor ?? styles.value.color },
          ]}
        >
          {value}
        </Text>

        <Pressable
          onPress={onIncrement}
          disabled={atMax}
          style={[styles.button, { width: dim, height: dim }, atMax && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}
