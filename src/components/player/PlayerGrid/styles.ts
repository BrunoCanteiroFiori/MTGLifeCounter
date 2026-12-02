import { StyleSheet } from "react-native";

import { spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  col: {
    flex: 1,
    flexDirection: "column",
    minWidth: 0,
    minHeight: 0,
  },
  row: {
    flex: 1,
    flexDirection: "row",
    minWidth: 0,
    minHeight: 0,
  },
  noPadding: {
    padding: 0,
  },
  cell: {
    flex: 1,
    padding: spacing.xs,
    minWidth: 0,
    minHeight: 0,
  },
});
