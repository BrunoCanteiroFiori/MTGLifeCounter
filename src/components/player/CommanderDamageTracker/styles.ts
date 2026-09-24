import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  name: {
    color: colors.text,
    fontSize: fontSize.sm,
    flex: 1,
  },
});
