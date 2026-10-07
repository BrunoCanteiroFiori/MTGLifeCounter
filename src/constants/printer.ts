export const PRINTER_WIDTHS = [384, 576] as const;
export type PrinterWidth = (typeof PRINTER_WIDTHS)[number];

export const DEFAULT_PRINTER_WIDTH: PrinterWidth = 384;

export const BLE_KNOWN_WRITE_SERVICES = [
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "000018f0-0000-1000-8000-00805f9b34fb",
] as const;

export const BLE_GENERIC_SERVICES = [
  "00001800-0000-1000-8000-00805f9b34fb",
  "00001801-0000-1000-8000-00805f9b34fb",
] as const;

export const BLE_SCAN_TIMEOUT_MS = 12000;
export const BLE_CONNECT_TIMEOUT_MS = 10000;
export const BLE_REQUESTED_MTU = 185;
export const BLE_DEFAULT_CHUNK_SIZE = 20;
export const BLE_ATT_OVERHEAD = 3;
export const BLE_CHUNK_DELAY_MS = 15;

export const FEED_LINES_AFTER_PRINT = 3;

/** Outros serviços BLE comuns em impressoras térmicas genéricas. O Web Bluetooth só enxerga serviços declarados de antemão. */
export const BLE_EXTRA_PRINTER_SERVICES = [
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "0000fff0-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
  "0000ae00-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
] as const;

export const BLE_WEB_CHUNK_SIZE = 100;
