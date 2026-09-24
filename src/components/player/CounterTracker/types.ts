import { CustomCounter } from "@/types/game";

export interface CounterTrackerProps {
  poison: number;
  customCounters: CustomCounter[];
  onAdjustPoison: (delta: number) => void;
  onAddCounter: (label: string) => void;
  onAdjustCounter: (counterId: string, delta: number) => void;
  onRemoveCounter: (counterId: string) => void;
}
