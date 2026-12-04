import { StyleSheet } from "react-native";

import { radius } from "@/constants/theme";

export const styles = StyleSheet.create({
  // fundo branco com margem: leitor de QR precisa de contraste e de borda clara em volta
  container: {
    backgroundColor: "#FFFFFF",
    borderRadius: radius.md,
    overflow: "hidden",
  },
  module: {
    position: "absolute",
    backgroundColor: "#000000",
  },
});
