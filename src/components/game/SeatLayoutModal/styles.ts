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
  sectionLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  options: {
    flexDirection: "row",
    gap: spacing.md,
  },
  option: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  optionActive: {
    borderColor: colors.accent,
  },
  optionLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
    textAlign: "center",
  },
  optionLabelActive: {
    color: colors.accent,
  },
  seat: {
    flex: 1,
    alignSelf: "stretch",
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  seatSelected: {
    borderColor: colors.text,
    transform: [{ scale: 0.94 }],
  },
  seatPressed: {
    opacity: 0.75,
  },
  seatName: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 3,
  },
  seatNameLarge: {
    fontSize: fontSize.lg,
  },
  buttons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
});
