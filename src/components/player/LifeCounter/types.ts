export interface LifeCounterProps {
  life: number;
  /** Devolver `false` avisa que a mudança não foi feita (ex: vida travada pelo outro lado): não entra no indicador. */
  onIncrement: (amount: number) => boolean | void;
  onDecrement: (amount: number) => boolean | void;
  /** Vida travada porque outro lado está mexendo (ex: "Mudando no celular"): botões apagados e o aviso na tela. */
  lockLabel?: string | null;
}
