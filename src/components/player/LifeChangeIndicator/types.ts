import { StyleProp, ViewStyle } from "react-native";

export interface LifeChangeIndicatorProps {
  delta: number;
  /** Tempo restante até o indicador sumir. */
  remainingMs: number;
  /** Duração total da contagem, pra calcular a barra de progresso. */
  totalMs: number;
  /** Posição calculada pelo LifeCounter (acima do número ou ao lado dele). */
  style?: StyleProp<ViewStyle>;
}
