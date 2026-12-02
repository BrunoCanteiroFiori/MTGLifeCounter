import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    flexGrow: 1,
    flexBasis: 120,
    borderRadius: radius.full,
    backgroundColor: colors.panelShade,
    borderWidth: 1,
    borderColor: colors.panelGlass,
    paddingLeft: spacing.sm,
    minHeight: 36,
  },
  label: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "600",
  },
  value: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
    minWidth: 26,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  button: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: {
    backgroundColor: colors.panelGlassStrong,
  },
  buttonText: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "700",
  },
});
