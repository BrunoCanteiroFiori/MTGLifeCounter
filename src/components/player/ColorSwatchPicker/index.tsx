import React from "react";
import { Pressable, View } from "react-native";

import { PLAYER_COLOR_PALETTE } from "@/constants/theme";
import { styles } from "./styles";
import { ColorSwatchPickerProps } from "./types";

export function ColorSwatchPicker({ value, onChange }: ColorSwatchPickerProps) {
  return (
    <View style={styles.row}>
      {PLAYER_COLOR_PALETTE.map((color) => (
        <Pressable
          key={color}
          onPress={() => onChange(color)}
          style={[styles.swatch, { backgroundColor: color }, color === value && styles.swatchActive]}
        />
      ))}
    </View>
  );
}
