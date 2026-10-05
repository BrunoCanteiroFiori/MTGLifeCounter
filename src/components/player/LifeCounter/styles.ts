import { StyleSheet } from "react-native";

import { colors, fontSize } from "@/constants/theme";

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
  hidden: {
    opacity: 0,
  },
});
