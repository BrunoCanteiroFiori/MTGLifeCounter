import { StyleSheet } from "react-native";

import { spacing } from "@/constants/theme";

const GAP = 3;

export const styles = StyleSheet.create({
  /** mesa deitada, como o aparelho no centro dela */
  table: {
    width: "100%",
    aspectRatio: 1.6,
    gap: GAP,
  },
  tableLarge: {
    aspectRatio: 1.9,
    gap: spacing.xs,
  },
  row: {
    flex: 1,
    flexDirection: "row",
    gap: GAP,
  },
  column: {
    flex: 1,
    gap: GAP,
  },
  gapLarge: {
    gap: spacing.xs,
  },
  cell: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
});
