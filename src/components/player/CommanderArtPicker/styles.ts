import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

/** Proporção do art_crop do Scryfall (~626x457). */
const ART_ASPECT_RATIO = 626 / 457;

export const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  current: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  currentActive: {
    borderWidth: 1,
    borderColor: colors.accent,
  },
  slotLabel: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  currentActions: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  secondaryBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  addPartnerBtn: {
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
  },
  addPartnerText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  slotHint: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  currentArt: {
    width: 96,
    aspectRatio: ART_ASPECT_RATIO,
    borderRadius: radius.sm,
  },
  currentInfo: {
    flex: 1,
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  currentName: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "700",
  },
  artist: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  removeBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  removeText: {
    color: colors.danger,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  searchRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  input: {
    flex: 1,
    color: colors.text,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.sm,
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnDisabled: {
    opacity: 0.6,
  },
  searchText: {
    fontSize: fontSize.md,
  },
  error: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  option: {
    width: "48%",
    borderRadius: radius.sm,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: colors.surfaceAlt,
  },
  optionSelected: {
    borderColor: colors.accent,
  },
  optionArt: {
    width: "100%",
    aspectRatio: ART_ASPECT_RATIO,
  },
  optionName: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "600",
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
  },
});
