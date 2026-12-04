import {
  BLE_CHUNK_DELAY_MS,
  BLE_EXTRA_PRINTER_SERVICES,
  BLE_KNOWN_WRITE_SERVICES,
  BLE_WEB_CHUNK_SIZE,
  KNOWN_PRINTERS_TIMEOUT_MS,
} from "@/constants/printer";
import { prioritizeServices } from "@/utils/printerServices";

// O lib.dom do TypeScript não traz os tipos do Web Bluetooth.
interface WebBluetoothCharacteristic {
  uuid: string;
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValueWithResponse(value: BufferSource): Promise<void>;
  writeValueWithoutResponse(value: BufferSource): Promise<void>;
}

interface WebBluetoothService {
  uuid: string;
  getCharacteristics(): Promise<WebBluetoothCharacteristic[]>;
}

interface WebBluetoothServer {
  getPrimaryServices(): Promise<WebBluetoothService[]>;
  disconnect(): void;
}

export interface WebBluetoothDevice {
  id: string;
  name?: string;
  gatt?: { connect(): Promise<WebBluetoothServer> };
  addEventListener(type: "gattserverdisconnected", listener: () => void): void;
}

interface WebBluetooth {
  requestDevice(options: { acceptAllDevices: true; optionalServices: string[] }): Promise<WebBluetoothDevice>;
  /** Dispositivos que o usuário já autorizou neste site; nem todo navegador tem. */
  getDevices?: () => Promise<WebBluetoothDevice[]>;
  /** false quando o aparelho não tem Bluetooth ou ele está desligado; nem todo navegador tem. */
  getAvailability?: () => Promise<boolean>;
}

export interface WebPrinterLink {
  chunkSize: number;
  write: (part: Uint8Array) => Promise<void>;
  close: () => void;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function getWebBluetooth(): WebBluetooth | null {
  if (typeof navigator === "undefined") return null;
  return (navigator as Navigator & { bluetooth?: WebBluetooth }).bluetooth ?? null;
}

export const isWebBluetoothAvailable = () => getWebBluetooth() !== null;

/** Abre o seletor de dispositivos do navegador. Deve ser chamado direto de um gesto do usuário (clique). */
export async function requestWebPrinter(): Promise<WebBluetoothDevice> {
  const bluetooth = getWebBluetooth();
  if (!bluetooth) throw new Error("Este navegador não tem Web Bluetooth. Use Chrome ou Edge.");
  return bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [...BLE_KNOWN_WRITE_SERVICES, ...BLE_EXTRA_PRINTER_SERVICES],
  });
}

/** Bluetooth do aparelho ligado? null quando o navegador não sabe dizer. */
export async function isBluetoothAdapterOn(): Promise<boolean | null> {
  const bluetooth = getWebBluetooth();
  if (!bluetooth || typeof bluetooth.getAvailability !== "function") return null;
  try {
    return await bluetooth.getAvailability();
  } catch {
    return null;
  }
}

/** Impressoras já autorizadas neste site (sem abrir a janela do navegador). Lista vazia se o navegador não suportar ou falhar. */
export async function getAuthorizedWebPrinters(): Promise<WebBluetoothDevice[]> {
  const bluetooth = getWebBluetooth();
  if (!bluetooth || typeof bluetooth.getDevices !== "function") return [];
  const timeout = new Promise<WebBluetoothDevice[]>((resolve) => setTimeout(() => resolve([]), KNOWN_PRINTERS_TIMEOUT_MS));
  try {
    return await Promise.race([bluetooth.getDevices(), timeout]);
  } catch {
    return [];
  }
}

export async function connectWebPrinter(device: WebBluetoothDevice, onDisconnected: () => void): Promise<WebPrinterLink> {
  if (!device.gatt) throw new Error("Dispositivo sem GATT.");
  device.addEventListener("gattserverdisconnected", onDisconnected);
  const server = await device.gatt.connect();

  const services = await server.getPrimaryServices();
  for (const service of prioritizeServices(services)) {
    const characteristics = await service.getCharacteristics();
    const characteristic =
      characteristics.find((c) => c.properties.writeWithoutResponse) ?? characteristics.find((c) => c.properties.write);
    if (!characteristic) continue;

    const withoutResponse = characteristic.properties.writeWithoutResponse;
    return {
      chunkSize: BLE_WEB_CHUNK_SIZE,
      close: () => server.disconnect(),
      write: async (part) => {
        const data = new Uint8Array(part); // cópia com ArrayBuffer próprio (a view original aponta pro buffer inteiro)
        if (withoutResponse) {
          await characteristic.writeValueWithoutResponse(data);
          await sleep(BLE_CHUNK_DELAY_MS);
        } else {
          await characteristic.writeValueWithResponse(data);
        }
      },
    };
  }

  server.disconnect();
  const found = services.map((s) => s.uuid).join(", ") || "nenhum";
  throw new Error(`Nenhuma característica de escrita encontrada. Serviços visíveis: ${found}`);
}
