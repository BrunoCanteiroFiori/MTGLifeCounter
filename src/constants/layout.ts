/** Jogadores por linha na grade, de cima pra baixo. 3, 5 e 6 jogadores usam colunas (ver PLAYER_COLUMN_LAYOUT). */
export const PLAYER_ROW_LAYOUT: Record<number, number[]> = {
  2: [1, 1],
  4: [2, 2],
  7: [4, 3],
  8: [4, 4],
};

/** Colunas (de esquerda pra direita) com índices de assento, de cima pra baixo. Ordem do array de jogadores = ordem horária. */
export const PLAYER_COLUMN_LAYOUT: Record<number, number[][]> = {
  3: [[0], [1, 2]],
  5: [[0], [1, 4], [2, 3]],
  6: [[0], [1, 5], [2, 4], [3]],
};

/** Altura reservada no modal do token (paddings, miniaturas, contador, hint) ao calcular a altura máxima da imagem em paisagem. */
export const TOKEN_LANDSCAPE_RESERVED_HEIGHT = 140;
export const TOKEN_PORTRAIT_IMAGE_HEIGHT_RATIO = 0.5;
export const CARD_ASPECT_RATIO = 63 / 88;

/** Menu popper (ex: ações do jogador): largura, altura de cada item, respiros e distância do botão. */
export const POPPER_WIDTH = 230;
export const POPPER_ITEM_HEIGHT = 48;
export const POPPER_PADDING = 4;
export const POPPER_MARGIN = 8;
export const POPPER_GAP = 4;

/** Miniatura do carrossel de tokens e espaço entre elas (usados também pra centralizar a selecionada). */
export const THUMB_WIDTH = 52;
export const THUMB_GAP = 6;
