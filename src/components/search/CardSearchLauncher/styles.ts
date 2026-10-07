import { Platform, StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  fab: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: { boxShadow: "0 4px 12px rgba(0,0,0,0.4)" },
      default: {
        shadowColor: "#000",
        shadowOpacity: 0.4,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      },
    }),
  },
  fabIcon: {
    fontSize: fontSize.xxl,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "700",
    textAlign: "center",
  },
  inputRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  input: {
    flex: 1,
    color: colors.text,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
  },
  micBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  micBtnActive: {
    backgroundColor: colors.danger,
  },
  micBtnDisabled: {
    opacity: 0.4,
  },
  micIcon: {
    fontSize: fontSize.lg,
  },
  hint: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    textAlign: "center",
  },
  actionsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  overlayBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.75)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  overlayCard: {
    alignItems: "center",
    gap: spacing.md,
    maxWidth: 360,
    width: "100%",
  },
  overlayCardLandscape: {
    maxWidth: 760,
  },
  overlayBody: {
    width: "100%",
    alignItems: "center",
    gap: spacing.md,
  },
  overlayBodyLandscape: {
    flexDirection: "row",
    alignItems: "center",
  },
  paneLandscape: {
    flex: 1,
    width: "auto",
  },
  pane: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  cardImage: {
    width: "100%",
    aspectRatio: 63 / 88,
    borderRadius: radius.lg,
  },
  revealContainer: {
    width: "100%",
    aspectRatio: 63 / 88,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  revealGrayBase: {
    ...StyleSheet.absoluteFill,
  },
  revealClip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  revealColorImage: {
    width: "100%",
    aspectRatio: 63 / 88,
  },
  cardName: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "700",
    textAlign: "center",
  },
  errorText: {
    color: colors.danger,
    fontSize: fontSize.md,
    textAlign: "center",
  },
});
