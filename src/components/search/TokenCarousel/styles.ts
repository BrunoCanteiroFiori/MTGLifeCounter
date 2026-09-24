import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: spacing.sm,
  },
  imageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  arrowDisabled: {
    opacity: 0.3,
  },
  arrowText: {
    color: colors.text,
    fontSize: fontSize.lg,
  },
  imageWrapper: {
    flex: 1,
  },
  cardImage: {
    width: "100%",
    aspectRatio: 63 / 88,
    borderRadius: radius.lg,
  },
  counter: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    textAlign: "center",
  },
  thumbRow: {
    flexDirection: "row",
  },
  thumbWrapper: {
    width: 44,
    aspectRatio: 63 / 88,
    borderRadius: radius.sm,
    marginRight: spacing.xs,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "transparent",
    opacity: 0.6,
  },
  thumbWrapperSelected: {
    borderColor: colors.primary,
    opacity: 1,
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
});
