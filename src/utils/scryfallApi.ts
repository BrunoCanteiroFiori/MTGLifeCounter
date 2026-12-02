import { Platform } from "react-native";

import { TRANSLATED_FILLER_WORDS } from "@/constants/mtgDictionary";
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

export function extractImageUrl(card: ScryfallCard): string | null {
  if (card.image_uris?.normal) return card.image_uris.normal;
  if (card.card_faces?.[0]?.image_uris?.normal) return card.card_faces[0].image_uris.normal;
  return null;
}

/** Imagem de maior resolução (672x936) pra impressão: mais pixels de origem = redução mais nítida. Cai pra `normal`. */
export function extractPrintImageUrl(card: ScryfallCard): string | null {
  if (card.image_uris?.large) return card.image_uris.large;
  if (card.card_faces?.[0]?.image_uris?.large) return card.card_faces[0].image_uris.large;
  return extractImageUrl(card);
}

export function extractThumbnailUrl(card: ScryfallCard): string | null {
  if (card.image_uris?.small) return card.image_uris.small;
  if (card.card_faces?.[0]?.image_uris?.small) return card.card_faces[0].image_uris.small;
  return extractImageUrl(card);
}

/** Recorte só da ilustração (sem moldura), usado de fundo no painel. Em carta de duas faces, a da frente. */
export function extractArtCropUrl(card: ScryfallCard): string | null {
  return card.image_uris?.art_crop ?? card.card_faces?.[0]?.image_uris?.art_crop ?? null;
}

async function searchScryfall(query: string, order = "name"): Promise<ScryfallCard[]> {
  try {
    const url = `${SCRYFALL_SEARCH}?q=${encodeURIComponent(query)}&order=${order}&unique=cards`;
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

interface TypeVariant {
  clause: string;
  specificity: number;
  priority: number;
}

function typeClause(type: string): string {
  return `type:"${type}"`;
}

/**
 * Variações da parte "o que é o token" da query, da mais específica pra mais frouxa.
 * Quando existem tipos reconhecidos no dicionário (tokenTypes), a busca fica
 * travada em `type:"X"`, nunca cai pro texto livre (que casa contra oracle text
 * e gera falsos positivos). Ordem: tipos + palavra traduzida que sobrou ("elfo
 * druida" -> Elf + Druid) > todos os tipos juntos (AND) > qualquer um dos tipos
 * (OR, pra combinações que não existem como token, ex: "elfo humano").
 * Texto livre só entra quando NENHUM tipo foi reconhecido (nome próprio).
 */
function buildTypeVariants(tokenTypes: string[], extraTypes: string[], nameCandidates: string[]): TypeVariant[] {
  const variants: TypeVariant[] = [];

  if (tokenTypes.length > 0) {
    if (extraTypes.length > 0) {
      const allTypes = [...tokenTypes, ...extraTypes];
      variants.push({ clause: allTypes.map(typeClause).join(" "), specificity: allTypes.length * 1.5, priority: 0 });
    }
    variants.push({ clause: tokenTypes.map(typeClause).join(" "), specificity: tokenTypes.length * 1.5, priority: 0 });
    if (tokenTypes.length > 1) {
      variants.push({ clause: `(${tokenTypes.map(typeClause).join(" or ")})`, specificity: 0.5, priority: 0 });
    }
  } else {
    nameCandidates.forEach((term, index) => {
      variants.push({ clause: typeClause(term), specificity: 1.5, priority: index });
      variants.push({ clause: `"${term}"`, specificity: 1, priority: index });
    });
  }
  if (variants.length === 0) {
    variants.push({ clause: "", specificity: 0, priority: 0 });
  }
  return variants;
}

/** Monta as tentativas de query (tipo x P/T x keywords) ordenadas por score, da mais específica pra mais frouxa. */
function buildAttempts(
  typeVariants: TypeVariant[],
  power: number | null,
  toughness: number | null,
  keywords: string[]
): Attempt[] {
  const ptOptions = power !== null ? [true, false] : [false];
  const kwOptions = keywords.length > 0 ? [true, false] : [false];

  const attempts: Attempt[] = [];
  for (const typeVariant of typeVariants) {
    for (const includePT of ptOptions) {
      for (const includeKw of kwOptions) {
        const parts = ["is:token"];
        if (typeVariant.clause) parts.push(typeVariant.clause);
        if (includePT) {
          parts.push(`power=${power}`);
          if (toughness !== null) parts.push(`toughness=${toughness}`);
        }
        if (includeKw) {
          for (const k of keywords) parts.push(k.includes(" ") ? `keyword:"${k}"` : `keyword:${k}`);
        }
        const score =
          typeVariant.specificity + (includePT ? 1 : 0) + (includeKw ? 1 : 0) - typeVariant.priority * 0.01;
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
 * Quando já há tipo reconhecido mas sobrou palavra fora do dicionário ("elfo druida"),
 * traduz o que sobrou e usa cada palavra como subtipo extra ("Druid"). Se a palavra
 * não for subtipo de verdade, a tentativa só volta vazia e a busca segue sem ela.
 */
async function resolveExtraTypes(parsed: ParsedCardQuery): Promise<string[]> {
  if (parsed.tokenTypes.length === 0 || !parsed.leftoverText) return [];
  const translated = await translateToEnglish(parsed.leftoverText);
  const knownTypes = parsed.tokenTypes.map((type) => type.toLowerCase());
  const words = translated
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => /^[a-z]{3,}$/.test(word))
    .filter((word) => !TRANSLATED_FILLER_WORDS.includes(word) && !knownTypes.includes(word))
    .map((word) => word[0].toUpperCase() + word.slice(1));
  return dedupeCaseInsensitive(words);
}

function subtypesOf(typeLine: string): string[] {
  const [, subtypes = ""] = typeLine.split("—");
  return subtypes.toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Pontua o quanto a carta casa com os tipos pedidos. O que conta é a FACE DA FRENTE,
 * que é a imagem exibida e impressa: "Dinosaur // Treasure" tem Treasure só no verso
 * e por isso fica atrás do token "Treasure" comum (era o dinossauro que aparecia
 * primeiro ao buscar "tesouro", já que o Scryfall ordena por nome).
 */
function scoreCardForTypes(card: ScryfallCard, wantedTypes: string[]): number {
  const wanted = wantedTypes.map((type) => type.toLowerCase());
  const frontTypeLine = card.card_faces?.[0]?.type_line ?? card.type_line?.split("//")[0] ?? "";
  const frontSubtypes = subtypesOf(frontTypeLine);
  const matchedCount = wanted.filter((type) => frontSubtypes.includes(type)).length;

  let score = matchedCount * 10;
  const isExactType =
    matchedCount > 0 && frontSubtypes.length === matchedCount && frontSubtypes.every((type) => wanted.includes(type));
  if (isExactType) score += 5;
  // token genérico (nome = tipo, ex: "Human") antes de token com nome próprio ("Arco-Flagellant")
  const frontName = (card.card_faces?.[0]?.name ?? card.name).toLowerCase();
  if (frontName === frontSubtypes.join(" ")) score += 2;
  if (!card.card_faces || card.card_faces.length < 2) score += 3;
  if (/legendary/i.test(frontTypeLine)) score -= 2;
  if (!/token/i.test(frontTypeLine)) score -= 5;
  return score;
}

/** Reordena (de forma estável) pondo primeiro as cartas cuja face da frente melhor casa com os tipos pedidos. */
export function rankCardsByTypes(cards: ScryfallCard[], wantedTypes: string[]): ScryfallCard[] {
  if (wantedTypes.length === 0) return cards;
  return cards
    .map((card, index) => ({ card, index, score: scoreCardForTypes(card, wantedTypes) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.card);
}

/**
 * Busca somente cartas do tipo TOKEN (is:token). Extrai poder/resistência,
 * habilidades (em português ou inglês) e tipos (inclusive compostos, ex:
 * "elfo cavaleiro" -> Elf + Knight) da fala/texto, e tenta a query do
 * Scryfall mais específica possível, relaxando progressivamente até achar
 * candidatos. Retorna os candidatos da tentativa vencedora (não só o
 * primeiro), ranqueados pelo tipo da face da frente, para permitir
 * desambiguação quando há mais de um resultado.
 */
export async function searchCardSmart(
  rawQuery: string
): Promise<CardSearchResult & { queryUsed: string | null }> {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { cards: [], error: "Busca vazia", queryUsed: null };
  }

  const parsed = parseCardQuery(trimmed);
  const [nameCandidates, extraTypes] = await Promise.all([resolveNameCandidates(parsed), resolveExtraTypes(parsed)]);

  const typeVariants = buildTypeVariants(parsed.tokenTypes, extraTypes, nameCandidates);
  const attempts = buildAttempts(typeVariants, parsed.power, parsed.toughness, parsed.keywords);
  const wantedTypes = [...parsed.tokenTypes, ...extraTypes];

  for (const attempt of attempts) {
    const cards = await searchScryfall(attempt.query);
    if (cards.length > 0) {
      const ranked = rankCardsByTypes(cards, wantedTypes);
      return { cards: ranked.slice(0, MAX_CANDIDATES), error: null, queryUsed: attempt.query };
    }
  }

  return { cards: [], error: "Token não encontrado", queryUsed: null };
}

/**
 * Busca cartas que podem ser commander (is:commander) pelo nome, em inglês ou português
 * (lang:any casa o nome impresso em outros idiomas), ordenadas pela popularidade no EDHREC.
 * Para o segundo commander (partner) inclui também os Backgrounds ("Choose a Background").
 */
export async function searchCommanders(rawName: string, isPartner = false): Promise<CardSearchResult> {
  const name = rawName.trim().replace(/"/g, "");
  if (!name) return { cards: [], error: "Digite o nome do commander" };

  const commanderClause = isPartner ? "(is:commander or type:background)" : "is:commander";
  const nameClause = `name:"${name}"`;
  const english = await searchScryfall(`${commanderClause} ${nameClause}`, "edhrec");
  const cards =
    english.length > 0 ? english : await searchScryfall(`${commanderClause} lang:any ${nameClause}`, "edhrec");
  const withArt = cards.filter((card) => extractArtCropUrl(card) !== null);
  if (withArt.length === 0) return { cards: [], error: "Nenhum commander encontrado com esse nome" };
  return { cards: withArt.slice(0, MAX_CANDIDATES), error: null };
}
