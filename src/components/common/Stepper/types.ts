export interface StepperProps {
  label?: string;
  value: number;
  onIncrement: () => void;
  onDecrement: () => void;
  min?: number;
  max?: number;
  valueColor?: string;
  size?: "sm" | "md" | "lg";
}
