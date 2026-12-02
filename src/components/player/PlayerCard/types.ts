import { CommanderOpponent } from "@/components/player/CommanderDamageTracker/types";
import { SeatRotation } from "@/constants/layout";
import { CommanderArt, ManaColor, Player } from "@/types/game";

export interface PlayerCardProps {
  player: Player;
  opponents: CommanderOpponent[];
  rotation: SeatRotation;
  isFirstPlayer: boolean;
  isSpinHighlight?: boolean;
  isActiveTurn?: boolean;
  isEliminated?: boolean;
  turnNumber?: number;
  turnSeconds?: number;
  onAdvanceTurn?: () => void;
  onAdjustLife: (delta: number) => void;
  onSetColor: (color: string) => void;
  onSetCommanderArts: (arts: CommanderArt[]) => void;
  onAdjustCommanderDamage: (sourceId: string, delta: number) => void;
  onAdjustPoison: (delta: number) => void;
  onAdjustMana: (color: ManaColor, delta: number) => void;
  onResetMana: () => void;
  onAddCounter: (label: string) => void;
  onAdjustCounter: (counterId: string, delta: number) => void;
  onRemoveCounter: (counterId: string) => void;
}
