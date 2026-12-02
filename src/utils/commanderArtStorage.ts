import AsyncStorage from "@react-native-async-storage/async-storage";

import { CommanderArt, MAX_COMMANDERS } from "@/types/game";

const STORAGE_KEY = "mtglc:commander-arts:v1";

function toCommanderArt(value: unknown): CommanderArt | null {
  if (!value || typeof value !== "object") return null;
  const art = value as Record<string, unknown>;
  if (typeof art.cardName !== "string" || typeof art.artUrl !== "string") return null;
  return { cardName: art.cardName, artUrl: art.artUrl, artist: typeof art.artist === "string" ? art.artist : null };
}

/** Um assento salvo: lista de artes (commander + partner); aceita também o formato antigo de uma arte só. */
function toSeatArts(value: unknown): CommanderArt[] {
  const items = Array.isArray(value) ? value : [value];
  return items
    .map(toCommanderArt)
    .filter((art): art is CommanderArt => art !== null)
    .slice(0, MAX_COMMANDERS);
}

/** Artes salvas por assento (índice do jogador). Nunca lança: armazenamento indisponível vira lista vazia. */
export async function loadCommanderArts(): Promise<CommanderArt[][]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(toSeatArts) : [];
  } catch {
    return [];
  }
}

export async function saveCommanderArts(artsBySeat: CommanderArt[][]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(artsBySeat));
  } catch {
    // salvar a arte é conveniência; falhar não deve atrapalhar a partida
  }
}
