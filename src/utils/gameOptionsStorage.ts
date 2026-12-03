import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mtglc:game-options:v1";

/** Opções do jogo que valem entre partidas e aberturas do app. */
export interface SavedGameOptions {
  landReminderEnabled: boolean;
}

/** Opções salvas, ou null se não houver nada (ou o armazenamento falhar). Nunca lança. */
export async function loadGameOptions(): Promise<SavedGameOptions | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const options = parsed as Record<string, unknown>;
    return { landReminderEnabled: options.landReminderEnabled === true };
  } catch {
    return null;
  }
}

export async function saveGameOptions(options: SavedGameOptions): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // guardar a opção é conveniência; falhar não deve atrapalhar a partida
  }
}
