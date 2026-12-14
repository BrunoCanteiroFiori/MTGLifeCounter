import { StyleSheet } from "react-native";

import { SeatRotation } from "@/constants/layout";
import { colors, fontSize, radius, spacing } from "@/constants/theme";

const MODAL_MAX_WIDTH = 460;

/** Tamanho do modal girado: em 90°/270° a largura disponível é a altura da tela (e vice-versa). */
export function modalCardSize(windowWidth: number, windowHeight: number, rotation: SeatRotation) {
  const sideways = rotation === 90 || rotation === 270;
  const availableWidth = sideways ? windowHeight : windowWidth;
  const availableHeight = sideways ? windowWidth : windowHeight;
  return {
    width: Math.min(availableWidth * 0.92, MODAL_MAX_WIDTH),
    maxHeight: availableHeight * 0.85,
  };
}

export const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.panelBorder,
  },
  cardWithArt: {
    borderWidth: 2,
  },
  cardActiveTurn: {
    borderWidth: 3,
    borderColor: colors.accent,
  },
  cardEliminated: {
    opacity: 0.45,
  },
  scrim: {
    flex: 1,
    backgroundColor: colors.panelScrim,
    overflow: "hidden",
  },
  scrimWithArt: {
    backgroundColor: colors.panelScrimArt,
  },
  pager: {
    flex: 1,
    flexDirection: "row",
  },
  page: {
    height: "100%",
    overflow: "hidden",
  },
  eliminatedBadge: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  eliminatedText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    letterSpacing: 0.5,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  headerCompact: {
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  headerSide: {
    width: 36,
  },
  headerSideEnd: {
    alignItems: "flex-end",
  },
  extrasHint: {
    width: 36,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: colors.panelGlass,
    borderWidth: 1,
    borderColor: colors.panelGlass,
    alignItems: "center",
    justifyContent: "center",
  },
  extrasHintText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  initialsBadge: {
    marginHorizontal: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.panelShade,
    flexShrink: 1,
  },
  initials: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "900",
    letterSpacing: 1,
  },
  firstPlayerBadge: {
    fontSize: fontSize.lg,
  },
  turnRow: {
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  turnRowWithLand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  turnButtonSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
  },
  lifeArea: {
    flex: 1,
    minHeight: 0,
  },
  statusRow: {
    position: "absolute",
    bottom: spacing.xs,
    left: 0,
    right: 0,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  statusBadge: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    backgroundColor: colors.panelShade,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  // um por oponente, com a borda na cor dele
  commanderBadge: {
    borderWidth: 2,
  },
  commanderBadgeLethal: {
    color: colors.danger,
  },
  spinBlur: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
  },
  spinTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  spinDice: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -24,
    marginLeft: -24,
    fontSize: 48,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  modalDot: {
    width: 14,
    height: 14,
    borderRadius: radius.full,
  },
  modalTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "700",
  },
});
