import { Platform } from "react-native";

/** Tom do toque: subir (ganhou algo bom), descer (perdeu vida, levou dano/veneno) ou neutro (turno, cor, contador...). */
export type TapTone = "up" | "down" | "neutral";

/** Frequência (Hz) de cada tom: curto e agudo o bastante pra ouvir na mesa sem incomodar. */
const TONE_FREQUENCY: Record<TapTone, number> = { up: 880, down: 520, neutral: 680 };
const TAP_DURATION_S = 0.07;
const TAP_VOLUME = 0.12;

type AudioContextClass = typeof AudioContext;
let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  if (context) return context;
  const Context =
    (window as unknown as { AudioContext?: AudioContextClass }).AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
  if (!Context) return null;
  try {
    context = new Context();
  } catch {
    return null;
  }
  return context;
}

/**
 * Bipe curtinho (oscilador do Web Audio, sem arquivo de som) pro jogador sentir que o celular "controle" registrou
 * o toque. O navegador só libera o áudio depois de um toque na tela, então o 1º bipe sai já no 1º toque.
 */
export function playTapSound(tone: TapTone): void {
  const audio = audioContext();
  if (!audio) return;
  try {
    if (audio.state === "suspended") void audio.resume();
    const start = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(TONE_FREQUENCY[tone], start);
    // ataque rápido e queda exponencial: "tic" sem estalo
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(TAP_VOLUME, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + TAP_DURATION_S);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + TAP_DURATION_S + 0.02);
  } catch {
    // áudio indisponível (modo economia, aba em segundo plano): segue sem som
  }
}
