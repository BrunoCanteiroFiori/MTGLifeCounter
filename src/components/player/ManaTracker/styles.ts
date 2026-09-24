import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  cell: {
    alignItems: "center",
    gap: spacing.xs,
    width: 56,
  },
  symbol: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  value: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "700",
  },
  buttonsRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  smallBtn: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  smallBtnText: {
    color: colors.text,
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm,
  },
  resetBtn: {
    alignSelf: "flex-start",
  },
  resetText: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    textDecorationLine: "underline",
  },
});
