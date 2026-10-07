import { useEffect } from "react";
import { AppState, Platform } from "react-native";

type NavigationBarModule = typeof import("expo-navigation-bar");

// require lazy: se o módulo nativo não estiver no binário (ex: Expo Go), o app segue sem tela cheia em vez de quebrar.
function loadNavigationBar(): NavigationBarModule["NavigationBar"] | null {
  try {
    return (require("expo-navigation-bar") as NavigationBarModule).NavigationBar;
  } catch {
    return null;
  }
}

/** Esconde a barra de navegação do Android (reaparece só com swipe da borda); reaplica ao voltar pro app. */
export function useImmersiveMode() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const navigationBar = loadNavigationBar();
    if (!navigationBar) return;

    navigationBar.setHidden(true);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") navigationBar.setHidden(true);
    });
    return () => subscription.remove();
  }, []);
}
