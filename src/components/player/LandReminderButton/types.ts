export interface LandReminderButtonProps {
  /** Já marcou a land deste turno: o botão fica cinza e desabilitado até o turno passar. */
  played: boolean;
  onPress: () => void;
}
