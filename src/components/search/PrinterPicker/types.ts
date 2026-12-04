import { PrinterDevice, PrinterStatus } from "@/types/printer";
import { LocationPermissionState } from "@/utils/locationPermission";

/** Passo "Liberar Bluetooth" do Chrome do Android. */
export interface PrinterPermissionsStep {
  /** Ainda falta liberar: mostra o botão. */
  isPending: boolean;
  locationState: LocationPermissionState;
  message: string | null;
  isRequesting: boolean;
  onRequest: () => void;
}

export interface PrinterPickerProps {
  visible: boolean;
  status: PrinterStatus;
  devices: PrinterDevice[];
  /** Impressora usada por último: aparece destacada. */
  lastPrinterId: string | null;
  error: string | null;
  /** Null fora do Android, onde o passo não existe. */
  permissions: PrinterPermissionsStep | null;
  /** Abre a janela do navegador pra parear uma impressora nova (precisa vir direto do toque). */
  onSearchNew: () => void;
  onSelect: (device: PrinterDevice) => void;
  onClose: () => void;
}
