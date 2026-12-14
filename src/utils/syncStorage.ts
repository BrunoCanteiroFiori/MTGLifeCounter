import AsyncStorage from "@react-native-async-storage/async-storage";

import { SavedHostRoom } from "@/types/sync";
import { ROOM_CODE_PATTERN, randomClientId } from "@/utils/syncConfig";

const HOST_ROOM_KEY = "mtglc:sync-host-room:v1";
const CLIENT_ID_KEY = "mtglc:sync-client-id:v1";
const SEAT_KEY_PREFIX = "mtglc:sync-seat:v1:";
const ROOM_TOKEN_KEY_PREFIX = "mtglc:sync-room-token:v1:";

/** Sala da mesa só volta sozinha se for recente (o servidor apaga sala sem mesa depois de 2h). */
const HOST_ROOM_MAX_AGE_MS = 2 * 60 * 60 * 1000;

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

export async function loadHostRoom(): Promise<SavedHostRoom | null> {
  const value = (await readJson(HOST_ROOM_KEY)) as Partial<SavedHostRoom> | null;
  if (!value || typeof value.code !== "string" || typeof value.token !== "string" || typeof value.savedAt !== "number") {
    return null;
  }
  if (!ROOM_CODE_PATTERN.test(value.code) || Date.now() - value.savedAt > HOST_ROOM_MAX_AGE_MS) return null;
  return { code: value.code, token: value.token, savedAt: value.savedAt };
}

export function saveHostRoom(room: SavedHostRoom | null): Promise<void> {
  return writeJson(HOST_ROOM_KEY, room);
}

export async function loadClientId(): Promise<string> {
  const saved = await readJson(CLIENT_ID_KEY);
  if (typeof saved === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(saved)) return saved;
  const fresh = randomClientId();
  await writeJson(CLIENT_ID_KEY, fresh);
  return fresh;
}

/** Lugar escolhido no celular, por sala: id do jogador e a posição (o id muda se a mesa recarregar). */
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
 * Token de uma sala sem mesa, por código: se o servidor reiniciar e perder a sala, o celular que tem o token recria
 * com o mesmo código e manda o estado que tinha (os outros celulares voltam pra ela sozinhos).
 */
export async function loadRoomToken(code: string): Promise<string | null> {
  const value = await readJson(ROOM_TOKEN_KEY_PREFIX + code);
  return typeof value === "string" && /^[a-f0-9]{32}$/.test(value) ? value : null;
}

export function saveRoomToken(code: string, token: string | null): Promise<void> {
  return writeJson(ROOM_TOKEN_KEY_PREFIX + code, token);
}
