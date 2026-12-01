import {
  CREATURE_TYPE_MAP,
  KEYWORD_MAP,
  NUMBER_WORDS,
  STOPWORDS,
  TOKEN_WORDS,
} from "@/constants/mtgDictionary";

export interface ParsedCardQuery {
  power: number | null;
  toughness: number | null;
  keywords: string[];
  /** subtipos reconhecidos (criatura ou artefato), ex: ["Elf","Knight"] pra "elfo cavaleiro" */
  tokenTypes: string[];
  leftoverText: string;
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[.,;!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function removeWholeWord(text: string, word: string): string {
  return text.replace(new RegExp(`\\b${escapeRegex(word)}\\b`, "g"), " ");
}

function sortLongestFirst(entries: [string, string][]): [string, string][] {
  return entries.sort(
    (a, b) => b[0].split(" ").length - a[0].split(" ").length || b[0].length - a[0].length
  );
}

const KEYWORD_ENTRIES = sortLongestFirst(Object.entries(KEYWORD_MAP));

/** frases de tipo com mais de uma palavra (ex: "o mano"), casadas antes das palavras soltas */
const TYPE_PHRASE_ENTRIES = sortLongestFirst(
  Object.entries(CREATURE_TYPE_MAP).filter(([phrase]) => phrase.includes(" "))
);

/**
 * Extrai poder/resistência, habilidades (palavras-chave) e tipos de criatura
 * de uma frase falada/digitada em português ou inglês. Suporta múltiplas
 * palavras-chave simultâneas, tipos compostos ("gato zumbi" -> Cat + Zombie)
 * e conectores de P/R por extenso ("um barra um").
 */
export function parseCardQuery(raw: string): ParsedCardQuery {
  let text = normalize(raw);

  for (const word of TOKEN_WORDS) {
    text = removeWholeWord(text, word);
  }

  const keywords: string[] = [];
  for (const [phrase, slug] of KEYWORD_ENTRIES) {
    const regex = new RegExp(`\\b${escapeRegex(phrase)}\\b`);
    if (regex.test(text)) {
      if (!keywords.includes(slug)) keywords.push(slug);
      text = text.replace(regex, " ").replace(/\s+/g, " ").trim();
    }
  }

  const tokenTypes: string[] = [];
  for (const [phrase, type] of TYPE_PHRASE_ENTRIES) {
    const regex = new RegExp(`\\b${escapeRegex(phrase)}\\b`, "g");
    if (regex.test(text)) {
      if (!tokenTypes.includes(type)) tokenTypes.push(type);
      text = text.replace(regex, " ").replace(/\s+/g, " ").trim();
    }
  }

  for (const [word, digit] of Object.entries(NUMBER_WORDS)) {
    text = text.replace(new RegExp(`\\b${word}\\b`, "g"), String(digit));
  }

  let power: number | null = null;
  let toughness: number | null = null;
  // separador explícito primeiro, pra quantidade não virar poder: "dois um barra um" = 1/1, não 2/1
  const ptMatch =
    text.match(/\b(\d+)\s*(?:\/|-|barra|por|e)\s*(\d+)\b/) ?? text.match(/\b(\d+)\s+(\d+)\b/);
  if (ptMatch) {
    power = Number(ptMatch[1]);
    toughness = Number(ptMatch[2]);
    text = text.replace(ptMatch[0], " ");
  }

  for (const word of STOPWORDS) {
    text = removeWholeWord(text, word);
  }

  text = text.replace(/\s+/g, " ").trim();

  const unmatchedWords: string[] = [];
  for (const word of text.split(" ").filter(Boolean)) {
    const mapped = CREATURE_TYPE_MAP[word];
    if (mapped) {
      if (!tokenTypes.includes(mapped)) tokenTypes.push(mapped);
    } else if (!/^\d+$/.test(word)) {
      // número solto é quantidade ("dois tokens de elfo"), não faz parte do nome
      unmatchedWords.push(word);
    }
  }

  return {
    power,
    toughness,
    keywords,
    tokenTypes,
    leftoverText: unmatchedWords.join(" "),
  };
}
