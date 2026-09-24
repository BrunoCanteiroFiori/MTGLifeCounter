import { ManaColor, Player } from "@/types/game";

export interface PlayerCardOpponent {
  id: string;
  name: string;
  damage: number;
}

export interface PlayerCardProps {
  player: Player;
  opponents: PlayerCardOpponent[];
  isFirstPlayer: boolean;
  isSpinHighlight?: boolean;
  isActiveTurn?: boolean;
  isEliminated?: boolean;
  turnNumber?: number;
  turnSeconds?: number;
  onAdvanceTurn?: () => void;
  onAdjustLife: (delta: number) => void;
  onRenamePlayer: (name: string) => void;
  onSetColor: (color: string) => void;
  onAdjustCommanderDamage: (fromPlayerId: string, delta: number) => void;
  onAdjustPoison: (delta: number) => void;
  onAdjustMana: (color: ManaColor, delta: number) => void;
  onResetMana: () => void;
  onAddCounter: (label: string) => void;
  onAdjustCounter: (counterId: string, delta: number) => void;
  onRemoveCounter: (counterId: string) => void;
}

export type PlayerCardTab = "commander" | "counters" | "mana";

export interface TabDef {
  key: PlayerCardTab;
  label: string;
}
