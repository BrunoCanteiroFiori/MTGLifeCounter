import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "100%",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    // pouca folga à direita: a barra de rolagem fica rente à borda e o respiro vai no conteúdo (content)
    paddingVertical: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  content: {
    paddingRight: spacing.md,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  configRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    gap: spacing.lg,
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  layoutOptions: {
    flexDirection: "row",
    gap: spacing.md,
  },
  layoutOption: {
    flex: 1,
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  layoutOptionActive: {
    borderColor: colors.accent,
  },
  layoutOptionPressed: {
    opacity: 0.75,
  },
  layoutSeat: {
    flex: 1,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  layoutSeatText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  layoutLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
    textAlign: "center",
  },
  layoutLabelActive: {
    color: colors.accent,
  },
  /** assento do desenho grande: faixa na cor do jogador e o campo das iniciais no centro */
  mapSeat: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 2,
    backgroundColor: colors.surfaceAlt,
    overflow: "hidden",
    justifyContent: "center",
  },
  mapSeatBand: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 6,
  },
  mapInput: {
    minWidth: 0,
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
    letterSpacing: 2,
    textAlign: "center",
    paddingVertical: spacing.xs,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "700",
  },
  optionHint: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  confirmBox: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: "rgba(239, 68, 68, 0.12)",
  },
  confirmTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  confirmText: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  buttons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
});
