export const colors = {
  background: "#0B0B10",
  surface: "#17171F",
  surfaceAlt: "#252531",
  border: "#34344A",
  text: "#F5F5F5",
  textMuted: "#A0A0A0",
  primary: "#8B5CF6",
  primaryPressed: "#7C3AED",
  danger: "#EF4444",
  success: "#22C55E",
  poison: "#22C55E",
  /** Dourado do botão de turno e da coroa do 1º jogador. */
  accent: "#FBBF24",
  accentText: "#1A1405",
  /** Botão de lembrete da land do turno: verde-terra enquanto falta jogar, cinza depois de marcado. */
  landReminder: "#3F6212",
  landReminderBorder: "#A3E635",
  landReminderPlayed: "#52525B",
  /** Camadas escuras sobre a cor do jogador: deixam a cor viva nas bordas e o número legível no centro. */
  panelScrim: "rgba(8,8,14,0.42)",
  /** Scrim mais forte quando há arte do commander de fundo: a ilustração tem áreas claras e o número precisa ler. */
  panelScrimArt: "rgba(8,8,14,0.58)",
  panelGlass: "rgba(255,255,255,0.10)",
  panelGlassStrong: "rgba(255,255,255,0.18)",
  panelShade: "rgba(0,0,0,0.28)",
  /** Borda fina dos painéis (repetida no recorte do botão de busca pra parecer encaixado). */
  panelBorder: "rgba(255,255,255,0.14)",
  /** Tons claros pro indicador de variação de vida: precisam ler bem sobre qualquer cor de jogador. */
  lifeGain: "#86EFAC",
  lifeLoss: "#FCA5A5",
  /** Fundo do aviso "🔒 Mudando no celular/na mesa" sobre a vida travada. */
  lifeLockBadge: "rgba(0,0,0,0.6)",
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
  life: 120,
  lifeMin: 14,
} as const;
