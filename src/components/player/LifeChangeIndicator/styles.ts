import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

const BAR_WIDTH = 40;
const BAR_HEIGHT = 3;
/** Altura fixa do indicador; o LifeCounter reserva essa faixa pra vida não passar por cima dele. */
export const LIFE_CHANGE_INDICATOR_HEIGHT = 44;
/** Largura usada quando o indicador vai ao lado do número (caixa larga e baixa, ex: painel deitado em retrato). */
export const LIFE_CHANGE_INDICATOR_WIDTH = 52;

export const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: LIFE_CHANGE_INDICATOR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    opacity: 0.6,
  },
  delta: {
    fontSize: fontSize.lg,
    fontWeight: "800",
    color: colors.text,
  },
  gain: {
    color: colors.lifeGain,
  },
  loss: {
    color: colors.lifeLoss,
  },
  barTrack: {
    width: BAR_WIDTH,
    height: BAR_HEIGHT,
    borderRadius: radius.full,
    backgroundColor: "rgba(255,255,255,0.25)",
    overflow: "hidden",
  },
  barFill: {
    height: BAR_HEIGHT,
    backgroundColor: colors.text,
  },
  seconds: {
    marginTop: spacing.xs / 2,
    fontSize: 10,
    fontWeight: "700",
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
});

export const BAR_FULL_WIDTH = BAR_WIDTH;
