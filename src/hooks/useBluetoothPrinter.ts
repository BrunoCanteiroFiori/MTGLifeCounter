import { useCallback, useEffect, useRef, useState } from "react";
import { PermissionsAndroid, Platform } from "react-native";
import type { BleManager, Characteristic, Device } from "react-native-ble-plx";

import {
  BLE_ATT_OVERHEAD,
  BLE_CHUNK_DELAY_MS,
  BLE_COMPAT_BELOW_ANDROID_API,
  BLE_COMPAT_CHUNK_DELAY_MS,
  BLE_COMPAT_CHUNK_SIZE,
  BLE_PREFERRED_WRITE_CHARACTERISTICS,
  BLE_CONNECT_TIMEOUT_MS,
  BLE_DEFAULT_CHUNK_SIZE,
  BLE_REQUESTED_MTU,
  BLE_SCAN_TIMEOUT_MS,
  FEED_LINES_AFTER_PRINT,
} from "@/constants/printer";
import { PrinterDevice, PrinterStatus } from "@/types/printer";
import { toBase64 } from "@/utils/base64";
import { chunkBytes } from "@/utils/chunkBytes";
import { prioritizeServices } from "@/utils/printerServices";
import {
  connectWebPrinter,
  isWebBluetoothAvailable,
  requestWebPrinter,
  WebBluetoothDevice,
  WebPrinterLink,
} from "@/utils/webBluetooth";

interface WriteTarget {
  serviceUUID: string;
  characteristicUUID: string;
  supportsWithResponse: boolean;
  supportsWithoutResponse: boolean;
  chunkSize: number;
}

const PREFERRED_CHARACTERISTICS = new Set<string>(BLE_PREFERRED_WRITE_CHARACTERISTICS);
const compatByDefault = Platform.OS === "android" && Number(Platform.Version) < BLE_COMPAT_BELOW_ANDROID_API;

const isWeb = Platform.OS === "web";
const isSupported = Platform.OS === "android" || Platform.OS === "ios" || (isWeb && isWebBluetoothAvailable());

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Erro desconhecido de Bluetooth";
}

/** Chrome usa NotFoundError tanto para "usuário fechou o seletor" quanto para "sem adaptador Bluetooth": só o primeiro é silencioso. */
function isWebChooserCancel(error: unknown): boolean {
  return error instanceof Error && error.name === "NotFoundError" && /cancel/i.test(error.message);
}

function webBluetoothErrorMessage(error: unknown): string {
  const message = errorMessage(error);
  if (/adapter/i.test(message)) {
    return "O navegador não encontrou o Bluetooth deste aparelho. Ligue o Bluetooth (no PC, confira se ele tem Bluetooth) e tente de novo.";
  }
  if (/globally disabled|not allowed|permission/i.test(message)) {
    return `O navegador bloqueou o Bluetooth (${message}). Libere o Bluetooth/"Dispositivos por perto" para o navegador nas configurações.`;
  }
  return message;
}

const NO_DEVICES_FOUND_MESSAGE =
  "Nenhum dispositivo Bluetooth respondeu. Confira se o Bluetooth está ligado e, no Android 11 ou anterior, se a Localização também está ligada.";

function bluetoothStateMessage(state: string): string {
  switch (state) {
    case "Unsupported":
      return "Este aparelho não suporta Bluetooth LE (BLE), que a impressora usa. Aparelhos antigos só têm Bluetooth clássico.";
    case "Unauthorized":
      return "O app não tem permissão de Bluetooth. Libere nas configurações do aparelho.";
    case "PoweredOff":
      return "Bluetooth desligado. Ative e tente novamente.";
    default:
      return `Bluetooth indisponível (estado: ${state}).`;
  }
}

async function requestAndroidPermissions(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  const permissions =
    Number(Platform.Version) >= 31
      ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(permissions);
  return permissions.every((p) => result[p] === PermissionsAndroid.RESULTS.GRANTED);
}

/** Primeira characteristic gravável, priorizando os serviços conhecidos de impressoras térmicas. */
async function findWriteTarget(device: Device): Promise<Omit<WriteTarget, "chunkSize"> | null> {
  const services = await device.services();

  for (const service of prioritizeServices(services)) {
    const characteristics: Characteristic[] = await service.characteristics();
    const writables = characteristics.filter((c) => c.isWritableWithoutResponse || c.isWritableWithResponse);
    const writable =
      writables.find((c) => PREFERRED_CHARACTERISTICS.has(c.uuid.toLowerCase())) ??
      writables.find((c) => c.isWritableWithoutResponse) ??
      writables[0];
    if (writable) {
      return {
        serviceUUID: service.uuid,
        characteristicUUID: writable.uuid,
        supportsWithResponse: writable.isWritableWithResponse,
        supportsWithoutResponse: writable.isWritableWithoutResponse,
      };
    }
  }
  return null;
}

export function useBluetoothPrinter() {
  const [status, setStatus] = useState<PrinterStatus>("idle");
  const [devices, setDevices] = useState<PrinterDevice[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<PrinterDevice | null>(null);
  const [error, setError] = useState<string | null>(null);

  const managerRef = useRef<BleManager | null>(null);
  const deviceRef = useRef<Device | null>(null);
  const targetRef = useRef<WriteTarget | null>(null);
  const scanTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disconnectSubRef = useRef<{ remove: () => void } | null>(null);
  const [compatMode, setCompatModeState] = useState(compatByDefault);
  const [connectionInfo, setConnectionInfo] = useState<string | null>(null);
  const compatRef = useRef(compatByDefault);
  const webLinkRef = useRef<WebPrinterLink | null>(null);
  const webDevicesRef = useRef(new Map<string, WebBluetoothDevice>());
  const foundCountRef = useRef(0);

  // require lazy: o módulo nativo não existe no Expo Web.
  const getManager = useCallback((): BleManager => {
    if (!managerRef.current) {
      try {
        const { BleManager: Manager } = require("react-native-ble-plx") as typeof import("react-native-ble-plx");
        managerRef.current = new Manager();
      } catch {
        throw new Error("Bluetooth indisponível neste aparelho. No navegador, use Chrome ou Edge (Android ou PC) com o site em HTTPS.");
      }
    }
    return managerRef.current;
  }, []);

  const stopScan = useCallback(() => {
    if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
    scanTimeoutRef.current = null;
    managerRef.current?.stopDeviceScan();
    setStatus((current) => (current === "scanning" ? "idle" : current));
  }, []);

  // fim do tempo de busca sem nada encontrado: avisa em vez de deixar a lista vazia em silêncio
  const finishScan = useCallback(() => {
    stopScan();
    if (foundCountRef.current === 0) setError(NO_DEVICES_FOUND_MESSAGE);
  }, [stopScan]);

  const startScan = useCallback(async () => {
    if (!isSupported) {
      setError("Bluetooth indisponível. Use o app Android/iOS ou, no PC, Chrome/Edge.");
      return;
    }
    setError(null);
    setDevices([]);

    if (isWeb) {
      // o seletor do navegador substitui a lista de scan: o usuário escolhe lá e o dispositivo vira o único item
      setStatus("scanning");
      try {
        const found = await requestWebPrinter();
        webDevicesRef.current.set(found.id, found);
        setDevices([{ id: found.id, name: found.name ?? "Dispositivo sem nome", rssi: null }]);
      } catch (e) {
        if (!isWebChooserCancel(e)) setError(webBluetoothErrorMessage(e));
      } finally {
        setStatus("idle");
      }
      return;
    }

    if (!(await requestAndroidPermissions())) {
      setError("Permissão de Bluetooth negada.");
      return;
    }

    let manager: BleManager;
    try {
      manager = getManager();
      const state = await manager.state();
      if (state !== "PoweredOn") {
        setError(bluetoothStateMessage(state));
        return;
      }
    } catch (e) {
      setError(errorMessage(e));
      return;
    }

    setStatus("scanning");
    foundCountRef.current = 0;
    manager.startDeviceScan(null, { allowDuplicates: false }, (scanError, found) => {
      if (scanError) {
        setError(scanError.message);
        stopScan();
        return;
      }
      if (!found) return;
      // impressoras baratas às vezes não mandam o nome no anúncio: entram na lista pelo endereço, depois das com nome
      const name = found.name ?? found.localName;
      setDevices((prev) => {
        if (prev.some((d) => d.id === found.id)) return prev;
        foundCountRef.current = prev.length + 1;
        return [...prev, { id: found.id, name: name ?? `Sem nome (${found.id})`, rssi: found.rssi, unnamed: !name }].sort(
          (a, b) => Number(a.unnamed) - Number(b.unnamed) || (b.rssi ?? -999) - (a.rssi ?? -999),
        );
      });
    });
    scanTimeoutRef.current = setTimeout(finishScan, BLE_SCAN_TIMEOUT_MS);
  }, [finishScan, getManager, stopScan]);

  const disconnect = useCallback(async () => {
    disconnectSubRef.current?.remove();
    disconnectSubRef.current = null;
    const device = deviceRef.current;
    deviceRef.current = null;
    targetRef.current = null;
    webLinkRef.current?.close();
    webLinkRef.current = null;
    setConnectedDevice(null);
    setConnectionInfo(null);
    setStatus("idle");
    if (device) await device.cancelConnection().catch(() => undefined);
  }, []);

  const connect = useCallback(
    async (target: PrinterDevice): Promise<boolean> => {
      stopScan();
      setError(null);
      try {
        await disconnect();
        setStatus("connecting");

        if (isWeb) {
          const webDevice = webDevicesRef.current.get(target.id);
          if (!webDevice) throw new Error("Dispositivo não encontrado. Procure novamente.");
          webLinkRef.current = await connectWebPrinter(webDevice, () => {
            webLinkRef.current = null;
            setConnectedDevice(null);
            setStatus("idle");
          });
          setConnectedDevice(target);
          setStatus("connected");
          return true;
        }

        const manager = getManager();
        let device = await manager.connectToDevice(target.id, { timeout: BLE_CONNECT_TIMEOUT_MS });
        device = await device.discoverAllServicesAndCharacteristics();

        const writeTarget = await findWriteTarget(device);
        if (!writeTarget) {
          const found = (await device.services()).map((s) => s.uuid).join(", ") || "nenhum";
          throw new Error(`Nenhuma característica de escrita encontrada. Serviços: ${found}`);
        }

        let chunkSize = BLE_DEFAULT_CHUNK_SIZE;
        try {
          const withMtu = await device.requestMTU(BLE_REQUESTED_MTU);
          chunkSize = Math.max(BLE_DEFAULT_CHUNK_SIZE, withMtu.mtu - BLE_ATT_OVERHEAD);
        } catch {
          // iOS negocia o MTU sozinho e rejeita requestMTU; o payload padrão continua válido.
        }

        deviceRef.current = device;
        targetRef.current = { ...writeTarget, chunkSize };
        setConnectionInfo(
          `escrita ${writeTarget.characteristicUUID.slice(0, 8)}… (${
            writeTarget.supportsWithoutResponse ? "sem resposta" : "com resposta"
          }${writeTarget.supportsWithoutResponse && writeTarget.supportsWithResponse ? " + com resposta" : ""}), bloco ${chunkSize}B`,
        );
        disconnectSubRef.current = device.onDisconnected(() => {
          deviceRef.current = null;
          targetRef.current = null;
          setConnectedDevice(null);
          setConnectionInfo(null);
          setStatus("idle");
        });
        setConnectedDevice(target);
        setStatus("connected");
        return true;
      } catch (e) {
        setError(errorMessage(e));
        setStatus("idle");
        return false;
      }
    },
    [disconnect, getManager, stopScan],
  );

  const print = useCallback(async (bytes: Uint8Array) => {
    const webLink = webLinkRef.current;
    const device = deviceRef.current;
    const target = targetRef.current;
    if (!webLink && (!device || !target)) throw new Error("Impressora não conectada.");

    const feed = new Uint8Array([0x1b, 0x64, FEED_LINES_AFTER_PRINT]); // ESC d n
    const payload = new Uint8Array(bytes.length + feed.length);
    payload.set(bytes, 0);
    payload.set(feed, bytes.length);

    if (webLink) {
      for (const part of chunkBytes(payload, webLink.chunkSize)) await webLink.write(part);
      return;
    }

    if (!device || !target) throw new Error("Impressora não conectada.");

    const compat = compatRef.current;
    const chunkSize = compat ? BLE_COMPAT_CHUNK_SIZE : target.chunkSize;
    // normal: prefere sem resposta (rápido); compatível: prefere com resposta (o ack controla o fluxo)
    const withResponse = compat
      ? target.supportsWithResponse
      : !target.supportsWithoutResponse && target.supportsWithResponse;
    const delayMs = compat ? BLE_COMPAT_CHUNK_DELAY_MS : BLE_CHUNK_DELAY_MS;

    for (const part of chunkBytes(payload, chunkSize)) {
      const value = toBase64(part);
      if (withResponse) {
        await device.writeCharacteristicWithResponseForService(target.serviceUUID, target.characteristicUUID, value);
      } else {
        await device.writeCharacteristicWithoutResponseForService(target.serviceUUID, target.characteristicUUID, value);
        await sleep(delayMs);
      }
    }
  }, []);

  useEffect(
    () => () => {
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
      disconnectSubRef.current?.remove();
      webLinkRef.current?.close();
      deviceRef.current?.cancelConnection().catch(() => undefined);
      managerRef.current?.destroy().catch(() => undefined);
      managerRef.current = null;
    },
    [],
  );

  return {
    isSupported,
    status,
    devices,
    connectedDevice,
    error,
    isConnected: status === "connected",
    compatMode,
    setCompatMode: (value: boolean) => {
      compatRef.current = value;
      setCompatModeState(value);
    },
    connectionInfo,
    startScan,
    stopScan,
    connect,
    disconnect,
    print,
  };
}
