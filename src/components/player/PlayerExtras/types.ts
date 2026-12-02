import { CommanderOpponent } from "@/components/player/CommanderDamageTracker/types";
import { CustomCounter } from "@/types/game";

export type PlayerExtrasModal = "counters" | "mana" | "color" | "commander";

export interface PlayerExtrasProps {
  poison: number;
  customCounters: CustomCounter[];
  opponents: CommanderOpponent[];
  onAdjustCommanderDamage: (sourceId: string, delta: number) => void;
  onAdjustPoison: (delta: number) => void;
  onAdjustCounter: (counterId: string, delta: number) => void;
  onOpenModal: (modal: PlayerExtrasModal) => void;
  onBack: () => void;
}
