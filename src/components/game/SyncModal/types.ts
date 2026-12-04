import { SyncHost } from "@/hooks/useSyncHost";
import { Player } from "@/types/game";

export interface SyncModalProps {
  sync: SyncHost;
  players: Player[];
  onClose: () => void;
  /** Este aparelho vai ser o celular de um jogador (sala criada em outra mesa). */
  onJoinAsPlayer: () => void;
}
