const MYMEMORY_URL = "https://api.mymemory.translated.net/get";

/** Traduz texto de português (Brasil) para inglês via MyMemory. Em falha, retorna o texto original. */
export async function translateToEnglish(text: string): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return "";

  try {
    const url = `${MYMEMORY_URL}?q=${encodeURIComponent(trimmed)}&langpair=pt|en`;
    const response = await fetch(url);
    if (!response.ok) return trimmed;

    const data = await response.json();
    const translated: string | undefined = data?.responseData?.translatedText;
    return translated?.trim() || trimmed;
  } catch {
    return trimmed;
  }
}
