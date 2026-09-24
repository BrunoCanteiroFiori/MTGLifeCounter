import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  label: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  button: {
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: colors.text,
    fontSize: fontSize.xl,
    lineHeight: fontSize.xl,
  },
  value: {
    color: colors.text,
    minWidth: 48,
    textAlign: "center",
    fontWeight: "700",
  },
});

export const valueFontSize = {
  sm: fontSize.md,
  md: fontSize.xl,
  lg: fontSize.life,
} as const;

export const buttonSize = {
  sm: 32,
  md: 40,
  lg: 56,
} as const;
