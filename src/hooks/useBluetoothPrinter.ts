import { useCallback, useEffect, useRef, useState } from "react";

import { FEED_LINES_AFTER_PRINT } from "@/constants/printer";
import { PrinterDevice, PrinterStatus } from "@/types/printer";
import { chunkBytes } from "@/utils/chunkBytes";
import { loadLastPrinterId, saveLastPrinterId } from "@/utils/printerStorage";
import {
  connectWebPrinter,
  getAuthorizedWebPrinters,
  isWebBluetoothAvailable,
  requestWebPrinter,
  WebBluetoothDevice,
  WebPrinterLink,
} from "@/utils/webBluetooth";

const UNSUPPORTED_MESSAGE = "Este navegador não tem Bluetooth. Use Chrome ou Edge (Android ou PC) com o site em HTTPS.";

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

/** Falha do GATT ao conectar (impressora desligada, fora de alcance ou presa em outro aparelho) vira uma mensagem clara. */
function connectErrorMessage(error: unknown, printerName: string): string {
  const isUnreachable =
    error instanceof Error &&
    (error.name === "NetworkError" || /range|connection attempt failed|unknown error|timed? ?out|unreachable/i.test(error.message));
  if (isUnreachable) {
    return `Não consegui conectar em "${printerName}". Confira se a impressora está ligada, perto do aparelho e sem outro aparelho conectado nela.`;
  }
  return webBluetoothErrorMessage(error);
}

const toPrinterDevice = (device: WebBluetoothDevice): PrinterDevice => ({
  id: device.id,
  name: device.name ?? "Dispositivo sem nome",
});

/** Última usada primeiro; o resto em ordem alfabética. */
function sortPrinters(printers: PrinterDevice[], lastPrinterId: string | null): PrinterDevice[] {
  return [...printers].sort(
    (a, b) => Number(b.id === lastPrinterId) - Number(a.id === lastPrinterId) || a.name.localeCompare(b.name),
  );
}

export function useBluetoothPrinter() {
  const [status, setStatus] = useState<PrinterStatus>("idle");
  const [devices, setDevices] = useState<PrinterDevice[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<PrinterDevice | null>(null);
  const [lastPrinterId, setLastPrinterId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const webLinkRef = useRef<WebPrinterLink | null>(null);
  const webDevicesRef = useRef(new Map<string, WebBluetoothDevice>());
  // a janela do navegador pode nunca responder (ex.: permissão do Android travada): só a busca mais recente conta
  const searchIdRef = useRef(0);

  /** Lista as impressoras já autorizadas neste site, sem abrir a janela do navegador. */
  const loadKnownPrinters = useCallback(async () => {
    setError(null);
    if (!isWebBluetoothAvailable()) {
      setError(UNSUPPORTED_MESSAGE);
      return;
    }
    searchIdRef.current += 1; // abrir o modal de novo destrava uma busca que ficou pendurada
    setStatus((current) => (current === "idle" || current === "scanning" ? "loading" : current));
    const [authorized, lastId] = await Promise.all([getAuthorizedWebPrinters(), loadLastPrinterId()]);
    for (const device of authorized) webDevicesRef.current.set(device.id, device);
    setLastPrinterId(lastId);
    setDevices(sortPrinters(authorized.map(toPrinterDevice), lastId));
    setStatus((current) => (current === "loading" ? "idle" : current));
  }, []);

  /**
   * Abre a janela do navegador pra parear uma impressora nova e devolve a escolhida (null se cancelou ou falhou).
   * Precisa ser chamada direto do toque do usuário: o requestDevice vem antes de qualquer await.
   */
  const searchNewPrinter = useCallback(async (): Promise<PrinterDevice | null> => {
    if (!isWebBluetoothAvailable()) {
      setError(UNSUPPORTED_MESSAGE);
      return null;
    }
    const request = requestWebPrinter();
    const searchId = ++searchIdRef.current;
    setError(null);
    setStatus("scanning");
    try {
      const found = await request;
      if (searchId !== searchIdRef.current) return null;
      webDevicesRef.current.set(found.id, found);
      const printer = toPrinterDevice(found);
      setDevices((current) => [printer, ...current.filter((device) => device.id !== printer.id)]);
      return printer;
    } catch (e) {
      if (searchId === searchIdRef.current && !isWebChooserCancel(e)) setError(webBluetoothErrorMessage(e));
      return null;
    } finally {
      if (searchId === searchIdRef.current) setStatus("idle");
    }
  }, []);

  const disconnect = useCallback(() => {
    webLinkRef.current?.close();
    webLinkRef.current = null;
    setConnectedDevice(null);
    setStatus("idle");
  }, []);

  const connect = useCallback(
    async (target: PrinterDevice): Promise<boolean> => {
      setError(null);
      try {
        disconnect();
        setStatus("connecting");

        const webDevice = webDevicesRef.current.get(target.id);
        if (!webDevice) throw new Error("Dispositivo não encontrado. Procure novamente.");
        webLinkRef.current = await connectWebPrinter(webDevice, () => {
          webLinkRef.current = null;
          setConnectedDevice(null);
          setStatus("idle");
        });
        setConnectedDevice(target);
        setLastPrinterId(target.id);
        void saveLastPrinterId(target.id);
        setStatus("connected");
        return true;
      } catch (e) {
        setError(connectErrorMessage(e, target.name));
        setStatus("idle");
        return false;
      }
    },
    [disconnect],
  );

  const print = useCallback(async (bytes: Uint8Array) => {
    const webLink = webLinkRef.current;
    if (!webLink) throw new Error("Impressora não conectada.");

    const feed = new Uint8Array([0x1b, 0x64, FEED_LINES_AFTER_PRINT]); // ESC d n
    const payload = new Uint8Array(bytes.length + feed.length);
    payload.set(bytes, 0);
    payload.set(feed, bytes.length);

    for (const part of chunkBytes(payload, webLink.chunkSize)) await webLink.write(part);
  }, []);

  useEffect(
    () => () => {
      webLinkRef.current?.close();
    },
    [],
  );

  return {
    status,
    devices,
    connectedDevice,
    lastPrinterId,
    error,
    isConnected: status === "connected",
    loadKnownPrinters,
    searchNewPrinter,
    connect,
    disconnect,
    print,
  };
}
