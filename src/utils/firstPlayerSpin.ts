// só imports de tipo: os testes (node --test) importam este arquivo direto
import type { FirstPlayerSpin } from "@/types/game";

/** Um passo da animação do sorteio: quem fica destacado e por quanto tempo. */
export interface SpinFrame {
  playerId: string;
  delayMs: number;
}

/** Número de 32 bits a partir do texto (FNV-1a): mesma semente em todo aparelho. */
function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Gerador pseudoaleatório (mulberry32): a mesma semente dá a mesma sequência em todo aparelho. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sequência de destaques do sorteio, igual em todo aparelho (semente = id do sorteio): passa pelos candidatos
 * desacelerando e termina no sorteado. Nunca destaca o mesmo jogador duas vezes seguidas (com 2+ candidatos).
 */
export function spinFrames(spin: FirstPlayerSpin, winnerId: string, stepDelays: readonly number[]): SpinFrame[] {
  const candidates = spin.candidateIds.length > 0 ? spin.candidateIds : [winnerId];
  const random = seededRandom(hashSeed(spin.id));
  const frames: SpinFrame[] = [];
  let previous: string | null = null;
  for (const delayMs of stepDelays) {
    const options = candidates.length > 1 ? candidates.filter((id) => id !== previous) : candidates;
    const playerId = options[Math.floor(random() * options.length)];
    frames.push({ playerId, delayMs });
    previous = playerId;
  }
  frames.push({ playerId: winnerId, delayMs: 0 });
  return frames;
}

/** Id curto do sorteio (só precisa ser diferente do anterior); é a semente de quem ganha e da animação. */
export function newSpinId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Posição do sorteado entre `count` candidatos, tirada do id do sorteio: todo aparelho que aplicar a mesma ação de
 * novo jogo chega no mesmo 1º jogador (o reducer roda em cada aparelho da sala).
 */
export function spinWinnerIndex(spinId: string, count: number): number {
  if (count <= 0) return -1;
  return Math.floor(seededRandom(hashSeed(`${spinId}:winner`))() * count);
}
