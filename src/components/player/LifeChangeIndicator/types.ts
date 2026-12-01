export interface LifeChangeIndicatorProps {
  delta: number;
  /** Tempo restante até o indicador sumir. */
  remainingMs: number;
  /** Duração total da contagem, pra calcular a barra de progresso. */
  totalMs: number;
}
