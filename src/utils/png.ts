import { toBase64 } from "@/utils/base64";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

function u32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = Uint8Array.from(type.split("").map((c) => c.charCodeAt(0)));
  const body = new Uint8Array(typeBytes.length + data.length);
  body.set(typeBytes, 0);
  body.set(data, typeBytes.length);

  const out = new Uint8Array(4 + body.length + 4);
  out.set(u32(data.length), 0);
  out.set(body, 4);
  out.set(u32(crc32(body)), 4 + body.length);
  return out;
}

/** Envolve dados brutos em blocos "stored" (sem compressão) de um stream zlib válido. */
function zlibStore(raw: Uint8Array): Uint8Array {
  const MAX_BLOCK = 65535;
  const blocks: Uint8Array[] = [];
  let offset = 0;

  while (offset < raw.length || (offset === 0 && raw.length === 0)) {
    const size = Math.min(MAX_BLOCK, raw.length - offset);
    const isLast = offset + size >= raw.length;
    const header = new Uint8Array(5);
    header[0] = isLast ? 1 : 0;
    const len = size;
    const nlen = ~len & 0xffff;
    header[1] = len & 0xff;
    header[2] = (len >>> 8) & 0xff;
    header[3] = nlen & 0xff;
    header[4] = (nlen >>> 8) & 0xff;

    const block = new Uint8Array(5 + size);
    block.set(header, 0);
    block.set(raw.subarray(offset, offset + size), 5);
    blocks.push(block);

    offset += size;
    if (raw.length === 0) break;
  }

  const zlibHeader = new Uint8Array([0x78, 0x01]);
  const adler = u32(adler32(raw));
  const totalLen = blocks.reduce((sum, b) => sum + b.length, 0);
  const out = new Uint8Array(zlibHeader.length + totalLen + 4);
  out.set(zlibHeader, 0);
  let pos = zlibHeader.length;
  for (const b of blocks) {
    out.set(b, pos);
    pos += b.length;
  }
  out.set(adler, pos);
  return out;
}

/**
 * Codifica um bitmap grayscale (1 byte por pixel, 0-255) como PNG, sem
 * dependências externas (deflate "stored", sem compressão real).
 */
export function encodeGrayscalePng(pixels: Uint8Array, width: number, height: number): string {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // color type: grayscale
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const raw = new Uint8Array((width + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width + 1);
    raw[rowStart] = 0; // filter type: none
    raw.set(pixels.subarray(y * width, (y + 1) * width), rowStart + 1);
  }

  const idatData = zlibStore(raw);

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = chunk("IHDR", ihdr);
  const idatChunk = chunk("IDAT", idatData);
  const iendChunk = chunk("IEND", new Uint8Array(0));

  const total = signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length;
  const png = new Uint8Array(total);
  let pos = 0;
  png.set(signature, pos);
  pos += signature.length;
  png.set(ihdrChunk, pos);
  pos += ihdrChunk.length;
  png.set(idatChunk, pos);
  pos += idatChunk.length;
  png.set(iendChunk, pos);

  return `data:image/png;base64,${toBase64(png)}`;
}
