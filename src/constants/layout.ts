/** Formatos da mesa (linhas, colunas e rotação de cada assento) ficam em utils/seatLayout.ts, que os testes importam direto. */
export type { SeatRotation } from "@/utils/seatLayout";

/** Altura reservada no modal do token (paddings, miniaturas, contador, hint) ao calcular a altura máxima da imagem em paisagem. */
export const TOKEN_LANDSCAPE_RESERVED_HEIGHT = 140;
export const TOKEN_PORTRAIT_IMAGE_HEIGHT_RATIO = 0.5;
export const CARD_ASPECT_RATIO = 63 / 88;

/** Fração da largura do painel que o dedo precisa arrastar para trocar entre vida e contadores. */
export const PANEL_SWIPE_THRESHOLD = 0.25;
/** Arrasto mínimo (px) antes de o painel assumir o gesto, para não roubar toques nos botões. */
export const PANEL_SWIPE_SLOP = 12;

/** Miniatura do carrossel de tokens e espaço entre elas (usados também pra centralizar a selecionada). */
export const THUMB_WIDTH = 52;
export const THUMB_GAP = 6;

/** Recorte do botão de busca no centro da mesa (círculo na cor do fundo que "come" os cantos dos painéis). */
export const SEARCH_FAB_SIZE = 76;
/** Folga entre o botão de busca e a borda do recorte, igual ao espaço entre os painéis. */
export const SEARCH_FAB_GAP = 8;
