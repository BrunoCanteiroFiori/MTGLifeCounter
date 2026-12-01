import { PopperRect } from "@/utils/popperPosition";

export interface PopperMenuItem<K extends string> {
  key: K;
  label: string;
  icon?: string;
}

export interface PopperMenuProps<K extends string> {
  visible: boolean;
  /** Retângulo do botão que abriu o menu, em coordenadas da janela. */
  anchor: PopperRect | null;
  items: PopperMenuItem<K>[];
  onSelect: (key: K) => void;
  onClose: () => void;
}
