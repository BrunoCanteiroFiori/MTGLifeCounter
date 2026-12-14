import { SyncHost } from "@/hooks/useSyncHost";
import { Player } from "@/types/game";

export interface SyncModalProps {
  sync: SyncHost;
  players: Player[];
  onClose: () => void;
  /** Este aparelho vai ser o celular de um jogador (sala criada em outra mesa). */
  onJoinAsPlayer: () => void;
  /** Cria uma sala sem mesa com o jogo atual e abre o painel do jogador neste aparelho. */
  onCreatePhoneRoom: () => void;
  creatingPhoneRoom: boolean;
  phoneRoomError: string | null;
}
