import { ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  icon?: ReactNode;
  /** Pra leitor de tela, quando o rótulo é só um ícone (ex.: "📜"). */
  accessibilityLabel?: string;
}
