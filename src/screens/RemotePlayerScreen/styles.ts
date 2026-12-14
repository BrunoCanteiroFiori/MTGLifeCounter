import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.lg,
  },
  title: {
    color: colors.text,
    fontWeight: "900",
    fontSize: fontSize.xl,
    textAlign: "center",
  },
  titleAccent: {
    color: colors.accent,
  },
  message: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    textAlign: "center",
    maxWidth: 360,
  },
  codeInput: {
    width: 220,
    color: colors.accent,
    fontSize: 40,
    fontWeight: "900",
    letterSpacing: 10,
    textAlign: "center",
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  seats: {
    width: "100%",
    maxWidth: 420,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  seat: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: 88,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    gap: spacing.xs,
  },
  seatPressed: {
    opacity: 0.75,
  },
  seatName: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: "900",
  },
  seatLife: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "700",
    opacity: 0.85,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
  },
  topBarText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  topBarButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
  },
  topBarButtonText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  cardArea: {
    flex: 1,
    padding: spacing.xs,
  },
  spinBanner: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
  },
  spinBannerText: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
  },
});
