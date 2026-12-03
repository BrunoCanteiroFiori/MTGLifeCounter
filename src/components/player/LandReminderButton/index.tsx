import React from "react";
import { Pressable, Text } from "react-native";

import { styles } from "./styles";
import { LandReminderButtonProps } from "./types";

/**
 * Lembrete opcional da land do turno, no canto esquerdo do painel do jogador da vez.
 * Tocar marca a land como jogada: fica cinza e desabilitado até o turno passar.
 */
export function LandReminderButton({ played, onPress }: LandReminderButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={played ? "Land do turno já jogada" : "Marcar land do turno como jogada"}
      accessibilityState={{ disabled: played }}
      disabled={played}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.button, played && styles.played, pressed && !played && styles.pressed]}
    >
      <Text style={[styles.icon, played && styles.iconPlayed]}>⛰️</Text>
    </Pressable>
  );
}
