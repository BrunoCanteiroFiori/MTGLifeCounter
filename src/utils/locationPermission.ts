import { LOCATION_REQUEST_TIMEOUT_MS } from "@/constants/printer";

export type LocationPermissionState = "granted" | "denied" | "prompt" | "unknown";
export type LocationRequestResult = "granted" | "denied" | "unavailable" | "unsupported";

/** Chrome do Android: o Bluetooth do site depende das permissões do Chrome no sistema (Localização, Dispositivos por perto). */
export function isAndroidBrowser(): boolean {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}

/** Estado da permissão de localização do site, sem pedir nada. "unknown" se o navegador não informa. */
export async function getLocationPermissionState(): Promise<LocationPermissionState> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unknown";
  try {
    const status = await navigator.permissions.query({ name: "geolocation" });
    return status.state;
  } catch {
    return "unknown";
  }
}

/**
 * Pede a localização só pra o Chrome pedir a permissão de Localização do Android e oferecer ligar a Localização,
 * que o Bluetooth precisa. A posição é descartada: não é guardada nem enviada.
 */
export function requestLocationPermission(): Promise<LocationRequestResult> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve("unsupported");
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      () => resolve("granted"),
      (positionError) =>
        resolve(positionError.code === positionError.PERMISSION_DENIED ? "denied" : "unavailable"),
      { timeout: LOCATION_REQUEST_TIMEOUT_MS, maximumAge: Infinity, enableHighAccuracy: false },
    );
  });
}
