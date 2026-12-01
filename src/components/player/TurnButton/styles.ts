import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    flexWrap: "wrap",
    alignContent: "center",
    columnGap: spacing.sm,
    minHeight: 44,
    maxWidth: "92%",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    boxShadow: "0 0 12px rgba(251, 191, 36, 0.55)",
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  label: {
    color: colors.accentText,
    fontSize: fontSize.md,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  meta: {
    color: colors.accentText,
    fontSize: fontSize.sm,
    fontWeight: "700",
    opacity: 0.75,
    fontVariant: ["tabular-nums"],
  },
});
