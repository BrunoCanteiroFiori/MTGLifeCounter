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
