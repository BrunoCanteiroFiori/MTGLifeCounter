import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const TILE_MIN_WIDTH = 64;

export const styles = StyleSheet.create({
  strip: {
    flexGrow: 0,
  },
  stripContent: {
    flexGrow: 1,
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.xs,
  },
  tile: {
    flexGrow: 1,
    minWidth: TILE_MIN_WIDTH,
    alignItems: "center",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: "transparent",
  },
  tilePressed: {
    opacity: 0.75,
  },
  tileActiveTurn: {
    borderColor: colors.accent,
  },
  tileEliminated: {
    opacity: 0.45,
  },
  tileScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.md - 2,
    backgroundColor: colors.panelScrim,
  },
  tileName: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  tileLife: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: "900",
    lineHeight: fontSize.xl + 2,
  },
  tileSpinHighlight: {
    borderColor: colors.text,
    transform: [{ scale: 1.06 }],
  },
  tileBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: spacing.xs,
  },
  tileBadgeLethal: {
    color: colors.danger,
  },
  tileBadge: {
    color: colors.text,
    fontSize: 11,
    fontWeight: "700",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "100%",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 2,
    // pouca folga à direita: a barra de rolagem fica rente à borda e o respiro vai no conteúdo (content)
    paddingVertical: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  content: {
    paddingRight: spacing.md,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  headerDot: {
    width: 14,
    height: 14,
    borderRadius: radius.full,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: "800",
  },
  readOnly: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  bigLife: {
    color: colors.text,
    fontSize: 64,
    fontWeight: "900",
    textAlign: "center",
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
  },
  rowLabel: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
  },
  rowValue: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
  },
  rowValueDanger: {
    color: colors.danger,
  },
  empty: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
});
