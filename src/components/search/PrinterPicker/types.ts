import { PrinterDevice, PrinterStatus } from "@/types/printer";

export interface PrinterPickerProps {
  visible: boolean;
  status: PrinterStatus;
  devices: PrinterDevice[];
  error: string | null;
  onScan: () => void;
  onSelect: (device: PrinterDevice) => void;
  onClose: () => void;
}
