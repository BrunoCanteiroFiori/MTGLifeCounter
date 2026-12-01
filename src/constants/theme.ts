export const colors = {
  background: "#121212",
  surface: "#1E1E1E",
  surfaceAlt: "#2A2A2A",
  border: "#3A3A3A",
  text: "#F5F5F5",
  textMuted: "#A0A0A0",
  primary: "#8B5CF6",
  danger: "#EF4444",
  success: "#22C55E",
  poison: "#22C55E",
  /** Tons claros pro indicador de variação de vida: precisam ler bem sobre qualquer cor de jogador. */
  lifeGain: "#86EFAC",
  lifeLoss: "#FCA5A5",
  mana: {
    W: "#F8F6D8",
    U: "#0E68AB",
    B: "#150B00",
    R: "#D3202A",
    G: "#00733E",
    C: "#B5B4B4",
  },
} as const;

export const PLAYER_COLOR_PALETTE = [
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#22C55E",
  "#06B6D4",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
] as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  full: 999,
} as const;

export const fontSize = {
  sm: 12,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 36,
  life: 48,
  lifeMin: 14,
} as const;
