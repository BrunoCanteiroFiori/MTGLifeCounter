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
  roomRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
  },
  roomInfo: {
    alignItems: "center",
    gap: spacing.xs,
    minWidth: 160,
  },
  codeLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  code: {
    color: colors.accent,
    fontSize: 48,
    fontWeight: "900",
    letterSpacing: 8,
  },
  link: {
    color: colors.text,
    fontSize: fontSize.sm,
    textAlign: "center",
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  seats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  seat: {
    flexGrow: 1,
    flexBasis: 110,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderWidth: 2,
    backgroundColor: colors.surfaceAlt,
  },
  seatName: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
  seatPhone: {
    fontSize: fontSize.md,
  },
  seatPhoneOff: {
    opacity: 0.25,
  },
  seatMine: {
    color: colors.accent,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
});
