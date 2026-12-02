import React from "react";
import { Pressable, Text } from "react-native";

import { formatMinutesSeconds } from "@/utils/formatTime";
import { styles } from "./styles";
import { TurnButtonProps } from "./types";

/**
 * Botão grande do jogador da vez: turno e cronômetro numa linha só (a fonte encolhe em vez de
 * quebrar, pra nunca descer por cima da vida). Tocar passa o turno.
 */
export function TurnButton({ turnNumber, turnSeconds, onPress }: TurnButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Passar turno"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        Turno {turnNumber}
        <Text style={styles.timer}>  {formatMinutesSeconds(turnSeconds)}</Text>
      </Text>
    </Pressable>
  );
}
