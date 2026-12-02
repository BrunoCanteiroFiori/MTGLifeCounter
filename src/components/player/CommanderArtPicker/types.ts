import { CommanderArt } from "@/types/game";

export interface CommanderArtPickerProps {
  /** commander e, se houver, o partner */
  value: CommanderArt[];
  onChange: (arts: CommanderArt[]) => void;
}
