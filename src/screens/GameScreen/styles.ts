import { StyleSheet } from "react-native";

import { SEARCH_FAB_SIZE } from "@/constants/layout";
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
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontWeight: "900",
    fontSize: fontSize.lg,
    letterSpacing: 1,
  },
  titleAccent: {
    color: colors.accent,
  },
  headerButtons: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  gridWrapper: {
    flex: 1,
    position: "relative",
    padding: spacing.xs,
  },
  fabCenter: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -SEARCH_FAB_SIZE / 2,
    marginTop: -SEARCH_FAB_SIZE / 2,
  },
});
