import * as jpeg from "jpeg-js";

import { imageToThermalBits, RGBAImage } from "@/utils/imageDithering";
import { encodeGrayscalePng } from "@/utils/png";
import { SCRYFALL_IMAGE_HEADERS } from "@/utils/scryfallApi";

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
 * Baixa a imagem da carta e a converte pra bitmap 1-bit na largura exata da bobina: redução por média de
 * área, esticamento de contraste, realce de bordas e dithering Floyd–Steinberg serpentina (ver
 * `imageToThermalBits`). Retorna os bytes ESC/POS prontos pra impressão e um PNG grayscale do mesmo bitmap
 * (pra pré-visualizar a conversão real na animação de confirmação).
 */
export async function convertCardForPrint(imageUrl: string, printerWidth: number): Promise<PrintConversion> {
  const source = await fetchImageRGBA(imageUrl);
  const { bits, width, height } = imageToThermalBits(source, printerWidth);

  const grayscalePixels = new Uint8Array(bits.length);
  for (let i = 0; i < bits.length; i++) grayscalePixels[i] = bits[i] ? 0 : 255;

  return {
    bytes: packEscPos(bits, width, height),
    previewUri: encodeGrayscalePng(grayscalePixels, width, height),
    width,
    height,
  };
}
