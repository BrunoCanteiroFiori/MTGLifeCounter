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
  life: {
    color: colors.text,
    fontSize: fontSize.life,
    fontWeight: "800",
    minWidth: 90,
    textAlign: "center",
  },
  lifeLow: {
    color: colors.danger,
  },
});
