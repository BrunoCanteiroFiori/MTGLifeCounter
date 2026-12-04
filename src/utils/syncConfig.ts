import { Platform } from "react-native";

/** Sala no formato do servidor: 4 caracteres, sem O/0 e I/1. */
export const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{4}$/;
export const ROOM_CODE_LENGTH = 4;

/** Rota da tela do jogador no celular. */
export const PLAYER_ROUTE = "/jogador";

function webLocation(): Location | null {
  return Platform.OS === "web" && typeof window !== "undefined" ? window.location : null;
}

/**
 * Endereço do WebSocket das salas. EXPO_PUBLIC_SYNC_URL manda (ex: ws://192.168.0.10:8787/sync);
 * no web publicado é o próprio site em /sync (o nginx repassa pro serviço de sincronização);
 * no `expo start` (porta 8081) aponta pro `npm run sync` local na 8787.
 */
export function getSyncUrl(): string | null {
  const configured = process.env.EXPO_PUBLIC_SYNC_URL;
  if (configured) return configured;
  const location = webLocation();
  if (!location) return null;
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  if (location.port === "8081") return `${protocol}//${location.hostname}:8787/sync`;
  return `${protocol}//${location.host}/sync`;
}

/** Endereço público do app web (pra montar o link/QR dos celulares). */
export function getWebOrigin(): string | null {
  const configured = process.env.EXPO_PUBLIC_WEB_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return webLocation()?.origin ?? null;
}

export function playerJoinUrl(code: string): string | null {
  const origin = getWebOrigin();
  return origin ? `${origin}${PLAYER_ROUTE}?sala=${code}` : null;
}

export function normalizeRoomCode(text: string): string {
  return text
    .toUpperCase()
    // O, 0, I e 1 não existem nos códigos: some com eles em vez de virar código inválido
    .replace(/[^A-HJ-NP-Z2-9]/g, "")
    .slice(0, ROOM_CODE_LENGTH);
}

/** Id aleatório estável do aparelho (o servidor e a mesa usam pra não aplicar a mesma ação duas vezes). */
export function randomClientId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
