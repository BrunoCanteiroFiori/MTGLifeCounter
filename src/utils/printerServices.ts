import { BLE_EXTRA_PRINTER_SERVICES, BLE_GENERIC_SERVICES, BLE_KNOWN_WRITE_SERVICES } from "@/constants/printer";

const KNOWN = new Set<string>([...BLE_KNOWN_WRITE_SERVICES, ...BLE_EXTRA_PRINTER_SERVICES]);
const GENERIC = new Set<string>(BLE_GENERIC_SERVICES);

/** Serviços conhecidos de impressoras térmicas primeiro; depois os demais, descartando os genéricos (GAP/GATT). */
export function prioritizeServices<T extends { uuid: string }>(services: T[]): T[] {
  const uuidOf = (s: T) => s.uuid.toLowerCase();
  return [
    ...services.filter((s) => KNOWN.has(uuidOf(s))),
    ...services.filter((s) => !KNOWN.has(uuidOf(s)) && !GENERIC.has(uuidOf(s))),
  ];
}
