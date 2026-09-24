import { ManaColor, ManaPool } from "@/types/game";

export interface ManaTrackerProps {
  mana: ManaPool;
  onAdjust: (color: ManaColor, delta: number) => void;
  onReset: () => void;
}
