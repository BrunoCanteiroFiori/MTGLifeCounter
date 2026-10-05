import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { NavigationBar } from "expo-navigation-bar";

/** Esconde a barra de navegação do Android (reaparece só com swipe da borda); reaplica ao voltar pro app. */
export function useImmersiveMode() {
  useEffect(() => {
    if (Platform.OS !== "android") return;

    NavigationBar.setHidden(true);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") NavigationBar.setHidden(true);
    });
    return () => subscription.remove();
  }, []);
}
