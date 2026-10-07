import * as jpeg from "jpeg-js";

import { encodeGrayscalePng } from "@/utils/png";
import { SCRYFALL_IMAGE_HEADERS } from "@/utils/scryfallApi";

interface RGBAImage {
  width: number;
  height: number;
  data: Uint8Array;
}

async function fetchImageRGBA(url: string): Promise<RGBAImage> {
  const response = await fetch(url, { headers: SCRYFALL_IMAGE_HEADERS });
  if (!response.ok) throw new Error(`Falha ao baixar a imagem da carta (${response.status}).`);
  const buffer = await response.arrayBuffer();
  let decoded: ReturnType<typeof jpeg.decode>;
  try {
    decoded = jpeg.decode(new Uint8Array(buffer), { useTArray: true });
  } catch {
    throw new Error("A imagem baixada da carta não é um JPEG válido.");
  }
  return { width: decoded.width, height: decoded.height, data: decoded.data as Uint8Array };
}

function resizeRGBA(src: RGBAImage, destWidth: number, destHeight: number): RGBAImage {
  const dest = new Uint8Array(destWidth * destHeight * 4);
  for (let y = 0; y < destHeight; y++) {
    const srcY = Math.min(src.height - 1, Math.floor((y * src.height) / destHeight));
    for (let x = 0; x < destWidth; x++) {
      const srcX = Math.min(src.width - 1, Math.floor((x * src.width) / destWidth));
      const srcIdx = (srcY * src.width + srcX) * 4;
      const destIdx = (y * destWidth + x) * 4;
      dest[destIdx] = src.data[srcIdx];
      dest[destIdx + 1] = src.data[srcIdx + 1];
      dest[destIdx + 2] = src.data[srcIdx + 2];
      dest[destIdx + 3] = src.data[srcIdx + 3];
    }
  }
  return { width: destWidth, height: destHeight, data: dest };
}

function toGrayscale(image: RGBAImage): Float32Array {
  const gray = new Float32Array(image.width * image.height);
  for (let i = 0; i < gray.length; i++) {
    const r = image.data[i * 4];
    const g = image.data[i * 4 + 1];
    const b = image.data[i * 4 + 2];
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return gray;
}

/**
 * Dithering Floyd–Steinberg: converte tons de cinza em pontos pretos/brancos
 * difundindo o erro de arredondamento para os vizinhos, simulando meio-tom.
 * Retorna 1 bit por pixel (1 = ponto preto a imprimir).
 */
function floydSteinbergDither(gray: Float32Array, width: number, height: number): Uint8Array {
  const buffer = Float32Array.from(gray);
  const bits = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const oldValue = buffer[idx];
      const isBlack = oldValue < 128;
      bits[idx] = isBlack ? 1 : 0;
      const error = oldValue - (isBlack ? 0 : 255);

      if (x + 1 < width) buffer[idx + 1] += (error * 7) / 16;
      if (y + 1 < height) {
        if (x > 0) buffer[idx + width - 1] += (error * 3) / 16;
        buffer[idx + width] += (error * 5) / 16;
        if (x + 1 < width) buffer[idx + width + 1] += (error * 1) / 16;
      }
    }
  }

  return bits;
}

/**
 * Empacota o bitmap 1bpp no comando raster ESC/POS (GS v 0), MSB primeiro,
 * prefixado pela inicialização da impressora (ESC @).
 */
function packEscPos(bits: Uint8Array, width: number, height: number): Uint8Array {
  const bytesPerRow = Math.ceil(width / 8);
  const dataLength = bytesPerRow * height;
  const header = new Uint8Array([
    0x1b, 0x40, // ESC @ (inicializa impressora)
    0x1d, 0x76, 0x30, 0x00, // GS v 0 m (raster bit image, densidade normal)
    bytesPerRow & 0xff,
    (bytesPerRow >> 8) & 0xff,
    height & 0xff,
    (height >> 8) & 0xff,
  ]);

  const out = new Uint8Array(header.length + dataLength);
  out.set(header, 0);

  for (let y = 0; y < height; y++) {
    for (let bx = 0; bx < bytesPerRow; bx++) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit++) {
        const x = bx * 8 + bit;
        if (x < width && bits[y * width + x]) {
          byte |= 0x80 >> bit;
        }
      }
      out[header.length + y * bytesPerRow + bx] = byte;
    }
  }

  return out;
}

export interface PrintConversion {
  bytes: Uint8Array;
  previewUri: string;
  width: number;
  height: number;
}

/**
 * Baixa a imagem da carta, redimensiona para a largura exata da bobina da
 * impressora e aplica dithering (Floyd–Steinberg). Retorna tanto os bytes
 * ESC/POS prontos para impressão quanto um PNG grayscale do mesmo bitmap
 * (para pré-visualizar a conversão real na animação de confirmação).
 */
export async function convertCardForPrint(imageUrl: string, printerWidth: number): Promise<PrintConversion> {
  const source = await fetchImageRGBA(imageUrl);
  const destHeight = Math.max(1, Math.round((source.height * printerWidth) / source.width));
  const resized = resizeRGBA(source, printerWidth, destHeight);
  const gray = toGrayscale(resized);
  const bits = floydSteinbergDither(gray, printerWidth, destHeight);

  const grayscalePixels = new Uint8Array(bits.length);
  for (let i = 0; i < bits.length; i++) grayscalePixels[i] = bits[i] ? 0 : 255;

  return {
    bytes: packEscPos(bits, printerWidth, destHeight),
    previewUri: encodeGrayscalePng(grayscalePixels, printerWidth, destHeight),
    width: printerWidth,
    height: destHeight,
  };
}
