import { Platform, ViewStyle } from "react-native";

/**
 * No navegador, o painel trata arrastar (virar página, rolar contadores) e segurar (+/−) sozinho: com isto o
 * navegador não rola, não dá zoom nem cancela o toque no meio pra fazer o gesto dele. No app nativo não faz nada.
 */
export const NO_BROWSER_GESTURES: ViewStyle | null =
  Platform.OS === "web" ? ({ touchAction: "none" } as unknown as ViewStyle) : null;
