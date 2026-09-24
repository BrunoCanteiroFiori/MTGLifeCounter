import { StyleSheet } from "react-native";

import { colors, fontSize, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontWeight: "700",
    fontSize: fontSize.lg,
  },
  configRow: {
    flexDirection: "row",
    gap: spacing.lg,
  },
  headerButtons: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  gridWrapper: {
    flex: 1,
    position: "relative",
  },
  fabCenter: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -32,
    marginTop: -32,
  },
});
