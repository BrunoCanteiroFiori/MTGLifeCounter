export interface NewGameSeat {
  initials: string;
  color: string;
}

export interface NewGameModalProps {
  playerCount: number;
  initialLife: number;
  /** Assentos atuais (iniciais e cor), usados para pré-preencher a tela. */
  seats: NewGameSeat[];
  /** Há partida em andamento: "Começar" pede confirmação antes de zerar tudo. */
  gameInProgress: boolean;
  onConfirm: (playerCount: number, initialLife: number, initials: string[]) => void;
  onCancel: () => void;
}
