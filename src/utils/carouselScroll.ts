/**
 * Offset horizontal que deixa o item `index` no centro da área visível, limitado às bordas do conteúdo
 * (nas pontas o item selecionado não consegue ficar centralizado).
 */
export function calculateCenteredScrollOffset(
  index: number,
  itemWidth: number,
  itemStep: number,
  viewportWidth: number,
  contentWidth: number
): number {
  const itemCenter = index * itemStep + itemWidth / 2;
  const maxOffset = Math.max(0, contentWidth - viewportWidth);
  return Math.min(maxOffset, Math.max(0, itemCenter - viewportWidth / 2));
}
