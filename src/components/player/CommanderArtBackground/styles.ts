import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
  },
  slice: {
    flex: 1,
    height: "100%",
  },
  divider: {
    width: 2,
    height: "100%",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
});
