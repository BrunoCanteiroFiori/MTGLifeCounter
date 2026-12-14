import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
  },
  zone: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  /** Vida travada pelo outro lado: os botões continuam recebendo o toque (pra soltar o segurar), só apagados. */
  zoneLocked: {
    opacity: 0.25,
  },
  zoneText: {
    color: colors.textMuted,
    fontSize: fontSize.xxl,
  },
  lifeBox: {
    flex: 2,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  life: {
    color: colors.text,
    fontWeight: "800",
    textAlign: "center",
    includeFontPadding: false,
  },
  lifeLow: {
    color: colors.danger,
  },
  lockBadge: {
    position: "absolute",
    bottom: spacing.xs,
    maxWidth: "100%",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.lifeLockBadge,
  },
  lockBadgeText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "700",
  },
  hidden: {
    opacity: 0,
  },
});
