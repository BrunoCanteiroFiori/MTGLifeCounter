import AsyncStorage from "@react-native-async-storage/async-storage";

import { GameState } from "@/types/game";
import { ROOM_CODE_PATTERN, randomClientId } from "@/utils/syncConfig";

const TABLE_ROOM_KEY = "mtglc:sync-table-room:v1";
const CLIENT_ID_KEY = "mtglc:sync-client-id:v1";
const TABLE_CLIENT_ID_KEY = "mtglc:sync-table-client-id:v1";
const SEAT_KEY_PREFIX = "mtglc:sync-seat:v1:";
const ROOM_TOKEN_KEY_PREFIX = "mtglc:sync-room-token:v1:";

/** Sala da tela de mesa só volta sozinha se for recente (o servidor apaga sala parada há 2h). */
const TABLE_ROOM_MAX_AGE_MS = 2 * 60 * 60 * 1000;

async function readJson(key: string): Promise<unknown> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    if (value === null) await AsyncStorage.removeItem(key);
    else await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // armazenamento cheio ou bloqueado: a sincronização continua, só não volta sozinha depois
  }
}

/**
 * Sala em que a tela de mesa está, com o último estado confirmado que ela viu (`n` = posição na sequência do servidor).
 * Ao recarregar a página a mesa volta pra sala já mostrando esse estado; se o servidor tiver perdido a sala, ela recria
 * com o token da sala (loadRoomToken) e manda esse estado.
 */
export interface SavedTableRoom {
  code: string;
  n: number;
  state: GameState | null;
  savedAt: number;
}

export async function loadTableRoom(): Promise<SavedTableRoom | null> {
  const value = (await readJson(TABLE_ROOM_KEY)) as Partial<SavedTableRoom> | null;
  if (!value || typeof value.code !== "string" || typeof value.savedAt !== "number") return null;
  if (!ROOM_CODE_PATTERN.test(value.code) || Date.now() - value.savedAt > TABLE_ROOM_MAX_AGE_MS) return null;
  const hasState = typeof value.n === "number" && !!value.state && typeof value.state === "object";
  return {
    code: value.code,
    n: hasState ? (value.n as number) : 0,
    state: hasState ? (value.state as GameState) : null,
    savedAt: value.savedAt,
  };
}

export function saveTableRoom(room: SavedTableRoom | null): Promise<void> {
  return writeJson(TABLE_ROOM_KEY, room);
}

/**
 * Id estável do aparelho nas salas. A tela de mesa tem um id próprio: o mesmo navegador pode estar na sala como mesa
 * e, em outra aba, como celular de um jogador (o servidor derruba a conexão velha de um id que conecta de novo).
 */
export async function loadClientId(role: "player" | "table" = "player"): Promise<string> {
  const key = role === "table" ? TABLE_CLIENT_ID_KEY : CLIENT_ID_KEY;
  const saved = await readJson(key);
  if (typeof saved === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(saved)) return saved;
  const fresh = randomClientId();
  await writeJson(key, fresh);
  return fresh;
}

/** Lugar escolhido no celular, por sala: id do jogador e a posição (o id muda num jogo novo com mais lugares). */
export interface SavedSeat {
  playerId: string;
  seatIndex: number;
}

export async function loadSeat(code: string): Promise<SavedSeat | null> {
  const value = (await readJson(SEAT_KEY_PREFIX + code)) as Partial<SavedSeat> | null;
  if (!value || typeof value.playerId !== "string" || typeof value.seatIndex !== "number") return null;
  return { playerId: value.playerId, seatIndex: value.seatIndex };
}

export function saveSeat(code: string, seat: SavedSeat | null): Promise<void> {
  return writeJson(SEAT_KEY_PREFIX + code, seat);
}

/**
 * Token de uma sala, por código: se o servidor reiniciar e perder a sala, o aparelho que tem o token recria com o
 * mesmo código e manda o estado que tinha (os outros aparelhos voltam pra ela sozinhos).
 */
export async function loadRoomToken(code: string): Promise<string | null> {
  const value = await readJson(ROOM_TOKEN_KEY_PREFIX + code);
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value) ? value : null;
}

export function saveRoomToken(code: string, token: string | null): Promise<void> {
  return writeJson(ROOM_TOKEN_KEY_PREFIX + code, token);
}
