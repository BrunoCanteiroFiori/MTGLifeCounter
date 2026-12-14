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
    height: "100%",
    maxHeight: 720,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: "800",
  },
  filters: {
    flexGrow: 0,
  },
  filtersContent: {
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.text,
  },
  chipText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  empty: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    textAlign: "center",
    paddingVertical: spacing.xl,
  },
  group: {
    gap: spacing.xs,
  },
  // separador do turno: linha na cor de quem estava com a vez, com o título no meio
  separator: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  separatorLine: {
    flex: 1,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.border,
  },
  separatorText: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  separatorTextCurrent: {
    color: colors.accent,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  time: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontVariant: ["tabular-nums"],
  },
  playerChip: {
    minWidth: 36,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
    alignItems: "center",
  },
  playerChipText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "900",
  },
  rowText: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
  },
  delta: {
    fontSize: fontSize.md,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  origin: {
    fontSize: fontSize.sm,
  },
});
