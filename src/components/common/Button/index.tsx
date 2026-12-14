import React from "react";
import { Pressable, Text } from "react-native";

import { styles, variantStyles } from "./styles";
import { ButtonProps } from "./types";

export function Button({ label, onPress, variant = "primary", disabled, icon, accessibilityLabel, compact }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      style={[styles.base, compact && styles.compact, variantStyles[variant], disabled && styles.disabled]}
    >
      {icon}
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}
