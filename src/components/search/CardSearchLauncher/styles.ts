import { StyleSheet } from "react-native";

import { SEARCH_FAB_GAP, SEARCH_FAB_SIZE } from "@/constants/layout";
import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  // recorte circular nos cantos dos painéis: fundo da tela + a mesma borda fina dos cards, sem sombra
  fabCutout: {
    width: SEARCH_FAB_SIZE,
    height: SEARCH_FAB_SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.panelBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  // botão no mesmo nível dos painéis: chapado, só um contorno claro por dentro; lupa desenhada com Views
  fab: {
    width: SEARCH_FAB_SIZE - SEARCH_FAB_GAP * 2,
    height: SEARCH_FAB_SIZE - SEARCH_FAB_GAP * 2,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  fabPressed: {
    transform: [{ scale: 0.92 }],
    backgroundColor: colors.primaryPressed,
  },
  searchIcon: {
    width: 26,
    height: 26,
  },
  searchLens: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 19,
    height: 19,
    borderRadius: radius.full,
    borderWidth: 3,
    borderColor: colors.text,
  },
  searchHandle: {
    position: "absolute",
    right: 0,
    bottom: 4,
    width: 11,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.text,
    transform: [{ rotate: "45deg" }],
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
    maxHeight: "100%",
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
