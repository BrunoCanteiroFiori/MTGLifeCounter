import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mtglc:last-printer:v1";

/** Id da última impressora conectada, ou null se não houver (ou o armazenamento falhar). Nunca lança. */
export async function loadLastPrinterId(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function saveLastPrinterId(id: string): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, id);
  } catch {
    // lembrar a impressora é conveniência; falhar não deve atrapalhar a impressão
  }
}
