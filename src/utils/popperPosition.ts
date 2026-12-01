export interface PopperRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PopperSize {
  width: number;
  height: number;
}

/**
 * Posição (canto superior esquerdo) do menu: alinhado à borda direita do botão, abaixo dele; se não couber
 * embaixo, vai pra cima. Sempre limitado à janela com `margin` de folga.
 */
export function calculatePopperPosition(
  anchor: PopperRect,
  menu: PopperSize,
  windowSize: PopperSize,
  margin: number,
  gap: number
): { left: number; top: number } {
  const maxLeft = Math.max(margin, windowSize.width - menu.width - margin);
  const left = Math.min(maxLeft, Math.max(margin, anchor.x + anchor.width - menu.width));

  const below = anchor.y + anchor.height + gap;
  const fitsBelow = below + menu.height + margin <= windowSize.height;
  const above = anchor.y - gap - menu.height;
  const maxTop = Math.max(margin, windowSize.height - menu.height - margin);
  const top = fitsBelow ? below : Math.min(maxTop, Math.max(margin, above));

  return { left, top };
}
