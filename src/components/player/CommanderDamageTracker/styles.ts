import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  tile: {
    flexGrow: 1,
    flexBasis: 64,
    minHeight: 58,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.panelGlassStrong,
  },
  tileWide: {
    flexBasis: 120,
  },
  tilePressed: {
    transform: [{ scale: 0.96 }],
  },
  tileShade: {
    flex: 1,
    backgroundColor: colors.panelShade,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: spacing.xs,
  },
  commanders: {
    flex: 1,
    alignSelf: "stretch",
    flexDirection: "row",
  },
  commanderDivider: {
    width: 1,
    marginVertical: spacing.xs,
    backgroundColor: colors.panelGlassStrong,
  },
  damageButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: spacing.xs,
  },
  commanderLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 10,
    fontWeight: "700",
    maxWidth: "90%",
  },
  initials: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    letterSpacing: 1,
  },
  damage: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
  },
  damageLethal: {
    color: colors.lifeLoss,
  },
  minusBtn: {
    position: "absolute",
    right: 2,
    bottom: 2,
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  minusText: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "800",
    lineHeight: fontSize.md + 2,
  },
});
