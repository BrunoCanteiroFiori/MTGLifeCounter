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
    padding: spacing.lg,
  },
  content: {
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
    paddingVertical: spacing.xs,
    borderWidth: 2,
    backgroundColor: colors.surfaceAlt,
  },
  seatNumber: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  seatNumberText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
    letterSpacing: 2,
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
