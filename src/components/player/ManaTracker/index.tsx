import React from "react";
import { Pressable, Text, View } from "react-native";

import { colors } from "@/constants/theme";
import { MANA_COLORS } from "@/types/game";
import { styles } from "./styles";
import { ManaTrackerProps } from "./types";

export function ManaTracker({ mana, onAdjust, onReset }: ManaTrackerProps) {
  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {MANA_COLORS.map((color) => (
          <View key={color} style={styles.cell}>
            <View style={[styles.symbol, { backgroundColor: colors.mana[color] }]} />
            <Text style={styles.value}>{mana[color]}</Text>
            <View style={styles.buttonsRow}>
              <Pressable style={styles.smallBtn} onPress={() => onAdjust(color, -1)}>
                <Text style={styles.smallBtnText}>−</Text>
              </Pressable>
              <Pressable style={styles.smallBtn} onPress={() => onAdjust(color, 1)}>
                <Text style={styles.smallBtnText}>+</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
      <Pressable style={styles.resetBtn} onPress={onReset}>
        <Text style={styles.resetText}>Zerar mana</Text>
      </Pressable>
    </View>
  );
}
