import { CommanderDamageSource } from "@/utils/players";

export interface CommanderOpponent {
  id: string;
  name: string;
  color: string;
  /** um commander, ou dois com partner, cada um com seu próprio dano */
  commanders: CommanderDamageSource[];
}

export interface CommanderDamageTrackerProps {
  opponents: CommanderOpponent[];
  /** sourceId identifica o commander (ver commanderSourceId) */
  onAdjust: (sourceId: string, delta: number) => void;
}
