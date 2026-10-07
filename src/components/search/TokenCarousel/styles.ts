import { StyleSheet } from "react-native";

import { CARD_ASPECT_RATIO, THUMB_GAP, THUMB_WIDTH } from "@/constants/layout";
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
  thumbViewport: {
    width: "100%",
  },
  thumbRow: {
    flexDirection: "row",
  },
  thumbWrapper: {
    width: THUMB_WIDTH,
    aspectRatio: CARD_ASPECT_RATIO,
    borderRadius: radius.sm,
    marginRight: THUMB_GAP,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "transparent",
    opacity: 0.55,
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
