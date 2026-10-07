import { StyleSheet } from "react-native";

import { colors, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: colors.surfaceAlt,
  },
  loading: {
    alignItems: "center",
    justifyContent: "center",
  },
  failed: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.danger,
    padding: spacing.xs,
    overflow: "hidden",
  },
  failedText: {
    color: colors.text,
    fontSize: 9,
    fontWeight: "700",
    textAlign: "center",
  },
});
