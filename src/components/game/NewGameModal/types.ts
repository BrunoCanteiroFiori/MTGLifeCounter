import { SeatLayoutId } from "@/utils/seatLayout";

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
  /** Opção do lembrete de land do turno; muda na hora, sem precisar começar um jogo novo. */
  landReminderEnabled: boolean;
  onChangeLandReminder: (enabled: boolean) => void;
  /** Formato da mesa (ausente = padrão do nº de jogadores); muda na hora, como o lembrete de land. */
  seatLayout?: SeatLayoutId;
  onChangeSeatLayout: (layout: SeatLayoutId) => void;
  /** `spinFirstPlayer`: começar já sorteando o 1º jogador (opção da própria tela, ligada por padrão) */
  onConfirm: (playerCount: number, initialLife: number, initials: string[], spinFirstPlayer: boolean) => void;
  onCancel: () => void;
}
