import { StyleSheet } from "react-native";

import { colors, fontSize, radius, spacing } from "@/constants/theme";

export const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 0,
  },
  cardActiveTurn: {
    borderWidth: 4,
    borderColor: "#FFFFFF",
  },
  cardEliminated: {
    opacity: 0.45,
  },
  eliminatedBadge: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  eliminatedText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "800",
    letterSpacing: 0.5,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  scrim: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  nameInput: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: "700",
    flex: 1,
  },
  firstPlayerBadge: {
    fontSize: fontSize.md,
  },
  turnBanner: {
    alignItems: "center",
    alignSelf: "flex-start",
    marginLeft: spacing.md,
    marginTop: spacing.xs,
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  turnBannerText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: fontSize.sm,
    fontWeight: "600",
  },
  turnBannerTime: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  spinBlur: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
  },
  spinTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  spinDice: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -24,
    marginLeft: -24,
    fontSize: 48,
  },
  lifeArea: {
    flex: 1,
    minHeight: 0,
  },
  iconRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  iconText: {
    fontSize: fontSize.lg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    maxHeight: "70%",
  },
  modalTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: "700",
  },
});
