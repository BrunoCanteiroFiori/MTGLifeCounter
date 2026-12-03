import { StyleSheet } from "react-native";

import { colors, fontSize, radius } from "@/constants/theme";

/** Mesmo tamanho do botão de turno, pra ficar alinhado ao lado dele. */
export const LAND_REMINDER_SIZE = 40;

export const styles = StyleSheet.create({
  button: {
    width: LAND_REMINDER_SIZE,
    height: LAND_REMINDER_SIZE,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.landReminder,
    borderWidth: 2,
    borderColor: colors.landReminderBorder,
  },
  played: {
    backgroundColor: colors.landReminderPlayed,
    borderColor: colors.landReminderPlayed,
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
  icon: {
    fontSize: fontSize.lg,
  },
  iconPlayed: {
    // emoji não muda de cor: apaga a figura pra reforçar o "cinza"
    opacity: 0.45,
  },
});
