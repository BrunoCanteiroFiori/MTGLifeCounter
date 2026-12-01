import React from "react";
import { Pressable, Text } from "react-native";

import { formatMinutesSeconds } from "@/utils/formatTime";
import { styles } from "./styles";
import { TurnButtonProps } from "./types";

/** Botão grande do jogador da vez: mostra rodada e cronômetro, tocar passa o turno. */
export function TurnButton({ turnNumber, turnSeconds, onPress }: TurnButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Passar turno"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.label}>
        PASSAR TURNO ›
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        Turno {turnNumber} · {formatMinutesSeconds(turnSeconds)}
      </Text>
    </Pressable>
  );
}
