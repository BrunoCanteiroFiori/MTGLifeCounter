type SpeechPackage = typeof import("expo-speech-recognition");

// require lazy em try/catch: o módulo nativo não existe no Expo Go nem no Web, e um import estático derrubaria o app inteiro.
function loadSpeechPackage(): SpeechPackage | null {
  try {
    return require("expo-speech-recognition") as SpeechPackage;
  } catch {
    return null;
  }
}

const speechPackage = loadSpeechPackage();

export const isSpeechAvailable = speechPackage !== null;
export const SpeechModule = speechPackage?.ExpoSpeechRecognitionModule ?? null;

const noopSpeechEvent = (() => {}) as unknown as SpeechPackage["useSpeechRecognitionEvent"];
export const useSpeechEvent = speechPackage?.useSpeechRecognitionEvent ?? noopSpeechEvent;
