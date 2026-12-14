import { StyleSheet } from "react-native";

import { SEARCH_FAB_SIZE } from "@/constants/layout";
import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    gap: spacing.sm,
  },
  title: {
    flexShrink: 1,
    color: colors.text,
    fontWeight: "900",
    fontSize: fontSize.lg,
    letterSpacing: 1,
  },
  titleAccent: {
    color: colors.accent,
  },
  // celular em pé: os botões quebram linha em vez de passar da tela (no Samsung Internet a página inteira
  // encolhia pra caber a barra, e os painéis ficavam cortados e menores que a tela)
  headerButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    flexShrink: 1,
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
  // celular em pé: botões mais juntos, sem quebrar linha (se faltar espaço, quem encolhe é o título)
  headerButtonsCompact: {
    flexWrap: "nowrap",
    flexShrink: 0,
    gap: spacing.xs,
  },
  headerToggle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
  // versão nova pronta com a barra escondida: a setinha fica dourada pra chamar atenção
  headerToggleAlert: {
    color: colors.accent,
  },
  headerTogglePressed: {
    opacity: 0.7,
  },
  headerToggleText: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "800",
  },
  // com a barra escondida: botãozinho discreto no canto de cima, por cima dos painéis
  headerShowText: {
    fontSize: fontSize.md,
    lineHeight: fontSize.md + 2,
  },
  headerShow: {
    position: "absolute",
    top: 0,
    left: "50%",
    marginLeft: -24,
    width: 48,
    height: 24,
    borderBottomLeftRadius: radius.md,
    borderBottomRightRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.panelBorder,
    zIndex: 20,
  },
  gridWrapper: {
    flex: 1,
    position: "relative",
    padding: spacing.xs,
  },
  fabCenter: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -SEARCH_FAB_SIZE / 2,
    marginTop: -SEARCH_FAB_SIZE / 2,
  },
});
