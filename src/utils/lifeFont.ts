const DIGIT_WIDTH_RATIO = 0.65;
const HEIGHT_RATIO = 0.8;
// folga: a caixa encolhe (ex: borda do card do turno atual) e a medida pode chegar atrasada; sem folga o texto é cortado
const WIDTH_SAFETY = 0.8;

/** Maior fonte (até `maxSize`) em que o texto da vida cabe na caixa, por largura e por altura. */
export function calculateLifeFontSize(
  text: string,
  width: number,
  height: number,
  maxSize: number,
  minSize: number
): number {
  const byWidth = (width * WIDTH_SAFETY) / (Math.max(1, text.length) * DIGIT_WIDTH_RATIO);
  const byHeight = height * HEIGHT_RATIO;
  return Math.max(minSize, Math.floor(Math.min(maxSize, byWidth, byHeight)));
}

interface Size {
  width: number;
  height: number;
}

/** Fração mínima da altura que o número precisa manter pra valer a pena pôr o indicador em cima dele. */
const STACKED_MIN_HEIGHT_RATIO = 0.6;

/**
 * Onde pôr o indicador de variação de vida sem cobrir o número, e com que fonte o número fica:
 * - caixa alta: logo acima do número, reservando a altura do indicador em cima e embaixo (número segue centralizado);
 * - caixa baixa (sobraria pouca altura): à direita do número, reservando a largura dele dos dois lados.
 */
export function placeLifeChangeIndicator(
  text: string,
  box: Size,
  indicator: Size,
  maxSize: number,
  minSize: number
): { fontSize: number; style: { top: number; left?: number; right?: number; width?: number } } {
  const stackedHeight = box.height - indicator.height * 2;
  if (stackedHeight >= box.height * STACKED_MIN_HEIGHT_RATIO) {
    const fontSize = calculateLifeFontSize(text, box.width, stackedHeight, maxSize, minSize);
    return { fontSize, style: { top: Math.max(0, box.height / 2 - fontSize / 2 - indicator.height) } };
  }
  const fontSize = calculateLifeFontSize(text, box.width - indicator.width * 2, box.height, maxSize, minSize);
  return {
    fontSize,
    style: { top: Math.max(0, (box.height - indicator.height) / 2), left: box.width - indicator.width, right: 0, width: indicator.width },
  };
}
