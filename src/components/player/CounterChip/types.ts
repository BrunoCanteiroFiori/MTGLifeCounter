export interface CounterChipProps {
  label: string;
  value: number;
  valueColor?: string;
  onIncrement: () => void;
  onDecrement: () => void;
}
