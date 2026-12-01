/** Etapas de conversão de imagem pra bitmap 1-bit de impressora térmica. Funções puras, sem dependências. */

export interface RGBAImage {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface ThermalOptions {
  /** Percentil de sombras/realces descartado ao esticar o contraste (0-1). */
  levelClip: number;
  /** Intensidade do realce de bordas (0 = desligado). */
  sharpen: number;
}

export const DEFAULT_THERMAL_OPTIONS: ThermalOptions = { levelClip: 0.01, sharpen: 0.9 };

export function toGrayscale(image: RGBAImage): Float32Array {
  const gray = new Float32Array(image.width * image.height);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = 0.299 * image.data[i * 4] + 0.587 * image.data[i * 4 + 1] + 0.114 * image.data[i * 4 + 2];
  }
  return gray;
}

/**
 * Redução por média de área: cada pixel de saída é a média ponderada pela cobertura de todos os pixels de
 * origem que ele recobre. Ao contrário do vizinho mais próximo, não serrilha nem descarta detalhe fino.
 */
export function resizeGrayArea(src: Float32Array, srcW: number, srcH: number, destW: number, destH: number): Float32Array {
  const horizontal = new Float32Array(destW * srcH);
  const scaleX = srcW / destW;
  for (let x = 0; x < destW; x++) {
    const start = x * scaleX;
    const end = start + scaleX;
    const first = Math.floor(start);
    const last = Math.min(srcW - 1, Math.ceil(end) - 1);
    for (let y = 0; y < srcH; y++) {
      let sum = 0;
      let weightSum = 0;
      for (let sx = first; sx <= last; sx++) {
        const weight = Math.min(end, sx + 1) - Math.max(start, sx);
        sum += src[y * srcW + sx] * weight;
        weightSum += weight;
      }
      horizontal[y * destW + x] = sum / weightSum;
    }
  }

  const dest = new Float32Array(destW * destH);
  const scaleY = srcH / destH;
  for (let y = 0; y < destH; y++) {
    const start = y * scaleY;
    const end = start + scaleY;
    const first = Math.floor(start);
    const last = Math.min(srcH - 1, Math.ceil(end) - 1);
    for (let x = 0; x < destW; x++) {
      let sum = 0;
      let weightSum = 0;
      for (let sy = first; sy <= last; sy++) {
        const weight = Math.min(end, sy + 1) - Math.max(start, sy);
        sum += horizontal[sy * destW + x] * weight;
        weightSum += weight;
      }
      dest[y * destW + x] = sum / weightSum;
    }
  }
  return dest;
}

/** Estica o contraste: o tom no percentil `clip` vira preto e o do percentil `1 - clip` vira branco. */
export function autoLevel(gray: Float32Array, clip: number): Float32Array {
  const histogram = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) histogram[Math.max(0, Math.min(255, Math.round(gray[i])))]++;

  const target = gray.length * clip;
  let low = 0;
  let count = 0;
  while (low < 255 && count + histogram[low] <= target) count += histogram[low++];
  let high = 255;
  count = 0;
  while (high > 0 && count + histogram[high] <= target) count += histogram[high--];

  if (high - low < 16) return Float32Array.from(gray); // imagem quase uniforme: esticar só amplificaria ruído
  const range = high - low;
  const out = new Float32Array(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = Math.max(0, Math.min(255, ((gray[i] - low) / range) * 255));
  return out;
}

/** Realce de bordas (unsharp mask): soma à imagem a diferença entre ela e uma versão borrada (gaussiana 3x3). */
export function unsharpMask(gray: Float32Array, width: number, height: number, amount: number): Float32Array {
  if (amount <= 0) return Float32Array.from(gray);
  const out = new Float32Array(gray.length);
  const at = (x: number, y: number) => gray[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const blurred =
        (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1) +
          2 * at(x - 1, y) + 4 * at(x, y) + 2 * at(x + 1, y) +
          at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) / 16;
      const center = gray[y * width + x];
      out[y * width + x] = Math.max(0, Math.min(255, center + amount * (center - blurred)));
    }
  }
  return out;
}

/**
 * Dithering Floyd–Steinberg em varredura serpentina (as linhas alternam de direção, o que evita as "minhocas"
 * diagonais do varrimento sempre da esquerda pra direita). Retorna 1 bit por pixel (1 = ponto preto).
 */
export function floydSteinbergDither(gray: Float32Array, width: number, height: number): Uint8Array {
  const buffer = Float32Array.from(gray);
  const bits = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    const leftToRight = y % 2 === 0;
    const dir = leftToRight ? 1 : -1;
    for (let step = 0; step < width; step++) {
      const x = leftToRight ? step : width - 1 - step;
      const idx = y * width + x;
      const oldValue = buffer[idx];
      const isBlack = oldValue < 128;
      bits[idx] = isBlack ? 1 : 0;
      const error = oldValue - (isBlack ? 0 : 255);

      const nx = x + dir;
      if (nx >= 0 && nx < width) buffer[idx + dir] += (error * 7) / 16;
      if (y + 1 < height) {
        const bx = x - dir;
        if (bx >= 0 && bx < width) buffer[idx + width - dir] += (error * 3) / 16;
        buffer[idx + width] += (error * 5) / 16;
        if (nx >= 0 && nx < width) buffer[idx + width + dir] += (error * 1) / 16;
      }
    }
  }
  return bits;
}

/** Pipeline completo: cinza → redução por área → contraste → realce de bordas → dithering. */
export function imageToThermalBits(
  source: RGBAImage,
  destWidth: number,
  options: ThermalOptions = DEFAULT_THERMAL_OPTIONS
): { bits: Uint8Array; width: number; height: number } {
  const destHeight = Math.max(1, Math.round((source.height * destWidth) / source.width));
  const gray = toGrayscale(source);
  const resized = resizeGrayArea(gray, source.width, source.height, destWidth, destHeight);
  const leveled = autoLevel(resized, options.levelClip);
  const sharpened = unsharpMask(leveled, destWidth, destHeight, options.sharpen);
  return { bits: floydSteinbergDither(sharpened, destWidth, destHeight), width: destWidth, height: destHeight };
}
