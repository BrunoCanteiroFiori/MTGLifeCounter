import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    alignItems: "center",
  },
  segmentActive: {
    backgroundColor: colors.primary,
  },
  text: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    fontWeight: "600",
  },
  textActive: {
    color: colors.text,
  },
});
