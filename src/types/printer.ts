export type PrinterStatus = "idle" | "loading" | "scanning" | "connecting" | "connected";

export interface PrinterDevice {
  id: string;
  name: string;
}
