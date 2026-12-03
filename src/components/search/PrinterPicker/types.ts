import { PrinterDevice, PrinterStatus } from "@/types/printer";

export interface PrinterPickerProps {
  visible: boolean;
  status: PrinterStatus;
  devices: PrinterDevice[];
  /** Impressora usada por último: aparece destacada. */
  lastPrinterId: string | null;
  error: string | null;
  /** Abre a janela do navegador pra parear uma impressora nova (precisa vir direto do toque). */
  onSearchNew: () => void;
  onSelect: (device: PrinterDevice) => void;
  onClose: () => void;
}
