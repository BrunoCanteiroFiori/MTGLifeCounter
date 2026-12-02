export interface CommanderOpponent {
  id: string;
  name: string;
  color: string;
  damage: number;
}

export interface CommanderDamageTrackerProps {
  opponents: CommanderOpponent[];
  onAdjust: (fromPlayerId: string, delta: number) => void;
}
