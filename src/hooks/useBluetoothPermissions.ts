import { useCallback, useState } from "react";

import {
  getLocationPermissionState,
  isAndroidBrowser,
  LocationPermissionState,
  requestLocationPermission,
} from "@/utils/locationPermission";
import { loadBluetoothPermissionsGranted, saveBluetoothPermissionsGranted } from "@/utils/printerStorage";
import { isBluetoothAdapterOn } from "@/utils/webBluetooth";

const isAndroid = isAndroidBrowser();

const BLUETOOTH_OFF_MESSAGE = "Ligue o Bluetooth do celular e tente de novo.";
const LOCATION_DENIED_MESSAGE =
  "A Localização está bloqueada. Libere no cadeado ao lado do endereço do site > Permissões > Localização, e em Configurações > Apps > Chrome > Permissões > Localização e Dispositivos por perto. Depois toque em Liberar Bluetooth de novo.";
const LOCATION_UNAVAILABLE_MESSAGE =
  "Não consegui usar a Localização. Ligue a Localização no painel de atalhos do celular (deslize de cima pra baixo) e toque em Liberar Bluetooth de novo.";
const GRANTED_MESSAGE = "Permissões liberadas. Agora toque em Procurar nova impressora.";

/**
 * Passo "Liberar Bluetooth" do Chrome do Android: provoca os pedidos de permissão que o Bluetooth do site precisa.
 * Fora do Android não faz nada (o passo não aparece).
 */
export function useBluetoothPermissions() {
  const [isGranted, setIsGranted] = useState(false);
  const [locationState, setLocationState] = useState<LocationPermissionState>("unknown");
  const [message, setMessage] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);

  /** Lê o que já foi liberado, sem pedir nada (chamado ao abrir o modal). */
  const refresh = useCallback(async () => {
    if (!isAndroid) return;
    setMessage(null);
    const [stored, state] = await Promise.all([loadBluetoothPermissionsGranted(), getLocationPermissionState()]);
    setLocationState(state);
    setIsGranted(state === "granted" || (stored && state !== "denied"));
  }, []);

  const request = useCallback(async () => {
    setIsRequesting(true);
    setMessage(null);
    try {
      if ((await isBluetoothAdapterOn()) === false) {
        setMessage(BLUETOOTH_OFF_MESSAGE);
        return;
      }
      const result = await requestLocationPermission();
      setLocationState(await getLocationPermissionState());
      if (result === "denied") {
        setMessage(LOCATION_DENIED_MESSAGE);
        return;
      }
      if (result === "unavailable") {
        setMessage(LOCATION_UNAVAILABLE_MESSAGE);
        return;
      }
      void saveBluetoothPermissionsGranted();
      setIsGranted(true);
      setMessage(GRANTED_MESSAGE);
    } finally {
      setIsRequesting(false);
    }
  }, []);

  return {
    isAndroid,
    /** Mostra o passo "Liberar Bluetooth": Android e ainda não liberado (ou bloqueado depois). */
    needsPermissions: isAndroid && !isGranted,
    locationState,
    message,
    isRequesting,
    refresh,
    request,
  };
}
