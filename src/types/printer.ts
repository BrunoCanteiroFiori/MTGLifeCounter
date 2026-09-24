export type PrinterStatus = "idle" | "scanning" | "connecting" | "connected";

export interface PrinterDevice {
  id: string;
  name: string;
  rssi: number | null;
}
