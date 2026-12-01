export interface NewGameSeat {
  initials: string;
  color: string;
}

export interface NewGameModalProps {
  playerCount: number;
  initialLife: number;
  /** Assentos atuais (iniciais e cor), usados para pré-preencher a tela. */
  seats: NewGameSeat[];
  onConfirm: (playerCount: number, initialLife: number, initials: string[]) => void;
  onCancel: () => void;
}
