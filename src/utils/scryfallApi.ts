import { Platform } from "react-native";

import { CardSearchResult, ScryfallCard } from "@/types/scryfall";
import { ParsedCardQuery, parseCardQuery } from "@/utils/queryParser";
import { translateToEnglish } from "@/utils/translate";

const SCRYFALL_SEARCH = "https://api.scryfall.com/cards/search";
const MAX_CANDIDATES = 12;

// Scryfall rejeita (400 generic_user_agent) o User-Agent padrão do okhttp/CFNetwork. No web o navegador já
// envia o próprio, e um header customizado ali forçaria preflight de CORS.
const NATIVE_USER_AGENT = "MTGLifeCounter/1.0";
const isWeb = Platform.OS === "web";

const SCRYFALL_HEADERS: Record<string, string> = isWeb
  ? {}
  : { "User-Agent": NATIVE_USER_AGENT, Accept: "application/json;q=0.9,*/*;q=0.8" };

// o CDN de imagens (cards.scryfall.io) aplica a mesma regra de User-Agent da API
export const SCRYFALL_IMAGE_HEADERS: Record<string, string> = isWeb
  ? {}
  : { "User-Agent": NATIVE_USER_AGENT, Accept: "image/*,*/*;q=0.8" };

/** Source de <Image> pra imagem do Scryfall; headers só no nativo (no web forçariam fetch/CORS). */
export function scryfallImageSource(uri: string): { uri: string; headers?: Record<string, string> } {
  return isWeb ? { uri } : { uri, headers: SCRYFALL_IMAGE_HEADERS };
}

export function extractImageUrl(card: ScryfallCard): string | null {
  if (card.image_uris?.normal) return card.image_uris.normal;
  if (card.card_faces?.[0]?.image_uris?.normal) return card.card_faces[0].image_uris.normal;
  return null;
}

export function extractThumbnailUrl(card: ScryfallCard): string | null {
  if (card.image_uris?.small) return card.image_uris.small;
  if (card.card_faces?.[0]?.image_uris?.small) return card.card_faces[0].image_uris.small;
  return extractImageUrl(card);
}

async function searchScryfall(query: string): Promise<ScryfallCard[]> {
  try {
    const url = `${SCRYFALL_SEARCH}?q=${encodeURIComponent(query)}&order=name&unique=cards`;
    const response = await fetch(url, { headers: SCRYFALL_HEADERS });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data.data) ? data.data : [];
  } catch {
    return [];
  }
}

function dedupeCaseInsensitive(terms: (string | null)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const term of terms) {
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(term);
  }
  return result;
}

interface Attempt {
  query: string;
  score: number;
}

/**
 * Monta as tentativas de query, da mais específica pra mais frouxa.
 * Quando existem tipos reconhecidos no dicionário (tokenTypes), a busca
 * fica travada em `type:"X"` — nunca cai pro texto livre (que casa contra
 * oracle text e gera falsos positivos, ex: "tesouro" achando um dinossauro).
 * Texto livre só entra quando NENHUM tipo foi reconhecido (nome próprio).
 */
function buildAttempts(
  tokenTypes: string[],
  nameCandidates: string[],
  power: number | null,
  toughness: number | null,
  keywords: string[]
): Attempt[] {
  type NameVariant = { clause: string; specificity: number; priority: number };

  const nameVariants: NameVariant[] = [];

  if (tokenTypes.length > 0) {
    const clause = tokenTypes.map((t) => `type:"${t}"`).join(" ");
    nameVariants.push({ clause, specificity: tokenTypes.length * 1.5, priority: 0 });
  } else {
    nameCandidates.forEach((term, index) => {
      nameVariants.push({ clause: `type:"${term}"`, specificity: 1.5, priority: index });
      nameVariants.push({ clause: `"${term}"`, specificity: 1, priority: index });
    });
  }
  if (nameVariants.length === 0) {
    nameVariants.push({ clause: "", specificity: 0, priority: 0 });
  }

  const ptOptions = power !== null ? [true, false] : [false];
  const kwOptions = keywords.length > 0 ? [true, false] : [false];

  const attempts: Attempt[] = [];
  for (const nameVariant of nameVariants) {
    for (const includePT of ptOptions) {
      for (const includeKw of kwOptions) {
        const parts = ["is:token"];
        if (nameVariant.clause) parts.push(nameVariant.clause);
        if (includePT) {
          parts.push(`power=${power}`);
          if (toughness !== null) parts.push(`toughness=${toughness}`);
        }
        if (includeKw) {
          for (const k of keywords) parts.push(k.includes(" ") ? `keyword:"${k}"` : `keyword:${k}`);
        }
        const score =
          nameVariant.specificity + (includePT ? 1 : 0) + (includeKw ? 1 : 0) - nameVariant.priority * 0.01;
        attempts.push({ query: parts.join(" "), score });
      }
    }
  }

  const uniqueByQuery = new Map<string, Attempt>();
  for (const attempt of attempts) {
    if (!uniqueByQuery.has(attempt.query)) uniqueByQuery.set(attempt.query, attempt);
  }

  return Array.from(uniqueByQuery.values()).sort((a, b) => b.score - a.score);
}

async function resolveNameCandidates(parsed: ParsedCardQuery): Promise<string[]> {
  if (parsed.tokenTypes.length > 0 || !parsed.leftoverText) return [];
  const translated = await translateToEnglish(parsed.leftoverText);
  return dedupeCaseInsensitive([parsed.leftoverText, translated]);
}

/**
 * Busca somente cartas do tipo TOKEN (is:token). Extrai poder/resistência,
 * habilidades (em português ou inglês) e tipos (inclusive compostos, ex:
 * "elfo cavaleiro" -> Elf + Knight) da fala/texto, e tenta a query do
 * Scryfall mais específica possível, relaxando progressivamente até achar
 * candidatos. Retorna todos os candidatos da tentativa vencedora (não só o
 * primeiro) para permitir desambiguação quando há mais de um resultado.
 */
export async function searchCardSmart(
  rawQuery: string
): Promise<CardSearchResult & { queryUsed: string | null }> {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { cards: [], error: "Busca vazia", queryUsed: null };
  }

  const parsed = parseCardQuery(trimmed);
  const nameCandidates = await resolveNameCandidates(parsed);

  const attempts = buildAttempts(parsed.tokenTypes, nameCandidates, parsed.power, parsed.toughness, parsed.keywords);

  for (const attempt of attempts) {
    const cards = await searchScryfall(attempt.query);
    if (cards.length > 0) {
      return { cards: cards.slice(0, MAX_CANDIDATES), error: null, queryUsed: attempt.query };
    }
  }

  return { cards: [], error: "Token não encontrado", queryUsed: null };
}
