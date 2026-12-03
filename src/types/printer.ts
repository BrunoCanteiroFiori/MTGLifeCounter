export type PrinterStatus = "idle" | "scanning" | "connecting" | "connected";

export interface PrinterDevice {
  id: string;
  name: string;
  rssi: number | null;
  /** anúncio BLE sem nome: aparece pelo endereço, no fim da lista */
  unnamed?: boolean;
}
