import { TableRoom } from "@/hooks/useTableRoom";
import { Player } from "@/types/game";

export interface SyncModalProps {
  room: TableRoom;
  players: Player[];
  onClose: () => void;
  /** Este aparelho vai ser o celular de um jogador (sala criada em outro aparelho). */
  onJoinAsPlayer: () => void;
  /** Cria uma sala com o jogo atual e abre o painel do jogador neste aparelho. */
  onCreatePhoneRoom: () => void;
  creatingPhoneRoom: boolean;
  phoneRoomError: string | null;
}
