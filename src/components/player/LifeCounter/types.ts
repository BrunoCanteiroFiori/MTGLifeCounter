export interface LifeCounterProps {
  life: number;
  onIncrement: (amount: number) => void;
  onDecrement: (amount: number) => void;
}
