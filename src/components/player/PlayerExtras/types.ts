import { CommanderOpponent } from "@/components/player/CommanderDamageTracker/types";
import { RefObject } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from "react-native";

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
  /** a lista é rolada pelo gesto do painel (usePanelSwipe), que precisa da ScrollView e da posição atual */
  scrollRef?: RefObject<ScrollViewInstance | null>;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}
