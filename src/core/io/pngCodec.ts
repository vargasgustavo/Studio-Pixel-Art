import {
  createPixelBuffer,
  getPixelIndex,
  validateBufferDimensions,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import { computeCrc32 } from './pxforgeFormat';

export const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * Escala um PixelBuffer por um fator inteiro (1x a 16x) usando nearest-neighbor estrito (RF-082).
 */
export function scalePixelBufferNearestNeighbor(
  source: PixelBuffer,
  scaleFactor = 1
): PixelBuffer {
  const scale = Math.max(1, Math.min(16, Math.round(scaleFactor)));
  if (scale === 1) {
    return createPixelBuffer(source.width, source.height, source.data);
  }

  const outWidth = source.width * scale;
  const outHeight = source.height * scale;
  const out = createPixelBuffer(outWidth, outHeight);
  const srcData = source.data;
  const dstData = out.data;

  for (let y = 0; y < outHeight; y++) {
    const srcY = Math.floor(y / scale);
    for (let x = 0; x < outWidth; x++) {
      const srcX = Math.floor(x / scale);
      const sIdx = getPixelIndex(source.width, srcX, srcY);
      const dIdx = getPixelIndex(outWidth, x, y);
      dstData[dIdx] = srcData[sIdx] ?? 0;
      dstData[dIdx + 1] = srcData[sIdx + 1] ?? 0;
      dstData[dIdx + 2] = srcData[sIdx + 2] ?? 0;
      dstData[dIdx + 3] = srcData[sIdx + 3] ?? 0;
    }
  }

  return out;
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function readUint32BE(source: Uint8Array, offset: number): number {
  return (
    (((source[offset] ?? 0) << 24) |
      ((source[offset + 1] ?? 0) << 16) |
      ((source[offset + 2] ?? 0) << 8) |
      (source[offset + 3] ?? 0)) >>>
    0
  );
}

export function computeAdler32(data: Uint8Array): number {
  const MOD_ADLER = 65521;
  let a = 1;
  let b = 0;
  for (let i = 0; i < data.length; i++) {
    a = (a + (data[i] ?? 0)) % MOD_ADLER;
    b = (b + a) % MOD_ADLER;
  }
  return ((b << 16) | a) >>> 0;
}

function buildPngChunk(typeAscii: string, payload: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + payload.length);
  writeUint32BE(chunk, 0, payload.length);
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = typeAscii.charCodeAt(i) & 0xff;
  }
  chunk.set(payload, 8);
  const crcInput = chunk.subarray(4, 8 + payload.length);
  const crc = computeCrc32(crcInput);
  writeUint32BE(chunk, 8 + payload.length, crc);
  return chunk;
}

function wrapZlibStoredBlocks(raw: Uint8Array): Uint8Array {
  const maxBlockSize = 65535;
  const numBlocks = Math.max(1, Math.ceil(raw.length / maxBlockSize));
  const totalLength = 2 + numBlocks * 5 + raw.length + 4;
  const out = new Uint8Array(totalLength);

  // Cabeçalho Zlib RFC-1950 (CMF = 0x78, FLG = 0x01)
  out[0] = 0x78;
  out[1] = 0x01;

  let offset = 2;
  for (let b = 0; b < numBlocks; b++) {
    const start = b * maxBlockSize;
    const end = Math.min(start + maxBlockSize, raw.length);
    const len = end - start;
    const isFinal = b === numBlocks - 1 ? 1 : 0;

    out[offset++] = isFinal; // BFINAL=isFinal, BTYPE=00 (sem compressão com perda zero)
    out[offset++] = len & 0xff;
    out[offset++] = (len >>> 8) & 0xff;
    const nlen = ~len & 0xffff;
    out[offset++] = nlen & 0xff;
    out[offset++] = (nlen >>> 8) & 0xff;

    out.set(raw.subarray(start, end), offset);
    offset += len;
  }

  const adler = computeAdler32(raw);
  writeUint32BE(out, offset, adler);
  return out;
}

/**
 * Codifica um PixelBuffer para um arquivo PNG RGBA de 32 bits compatível com RFC-2083,
 * preservando 100% da transparência e suportando escala inteira nearest-neighbor.
 */
export function encodePng(buffer: PixelBuffer, scaleFactor = 1): Uint8Array {
  const target =
    scaleFactor > 1 ? scalePixelBufferNearestNeighbor(buffer, scaleFactor) : buffer;

  const { width, height, data } = target;
  validateBufferDimensions(width, height);

  // 1. Chunk IHDR (13 bytes)
  const ihdr = new Uint8Array(13);
  writeUint32BE(ihdr, 0, width);
  writeUint32BE(ihdr, 4, height);
  ihdr[8] = 8; // Bit depth = 8 bits por canal
  ihdr[9] = 6; // Color type = 6 (Truecolor RGBA)
  ihdr[10] = 0; // Compression = Deflate/Zlib
  ihdr[11] = 0; // Filter = Adaptive (0)
  ihdr[12] = 0; // Interlace = None (0)
  const ihdrChunk = buildPngChunk('IHDR', ihdr);

  // 2. Scanlines RGBA com filtro 0 (None) no início de cada linha
  const rowStride = width * 4 + 1;
  const rawScanlines = new Uint8Array(height * rowStride);
  for (let y = 0; y < height; y++) {
    const dstRowStart = y * rowStride;
    rawScanlines[dstRowStart] = 0; // Filter type 0 (None)
    const srcRowStart = y * width * 4;
    rawScanlines.set(data.subarray(srcRowStart, srcRowStart + width * 4), dstRowStart + 1);
  }

  const zlibData = wrapZlibStoredBlocks(rawScanlines);
  const idatChunk = buildPngChunk('IDAT', zlibData);

  // 3. Chunk IEND (0 bytes)
  const iendChunk = buildPngChunk('IEND', new Uint8Array(0));

  const finalPng = new Uint8Array(
    PNG_SIGNATURE.length + ihdrChunk.length + idatChunk.length + iendChunk.length
  );
  let pos = 0;
  finalPng.set(PNG_SIGNATURE, pos);
  pos += PNG_SIGNATURE.length;
  finalPng.set(ihdrChunk, pos);
  pos += ihdrChunk.length;
  finalPng.set(idatChunk, pos);
  pos += idatChunk.length;
  finalPng.set(iendChunk, pos);

  return finalPng;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Descomprime um fluxo Zlib (RFC-1950 / RFC-1951) suportando blocos stored (BTYPE=00),
 * fixed Huffman (BTYPE=01) e dynamic Huffman (BTYPE=10).
 */
function inflateZlibStream(zlibBytes: Uint8Array, expectedOutputSize: number): Uint8Array {
  if (zlibBytes.length < 6) {
    throw new Error('Fluxo Zlib no PNG truncado ou inválido.');
  }

  const cmf = zlibBytes[0]!;
  const flg = zlibBytes[1]!;
  if ((cmf & 0x0f) !== 8 || ((cmf << 8) + flg) % 31 !== 0) {
    throw new Error('Cabeçalho Zlib inválido nos dados IDAT do PNG.');
  }

  const out = new Uint8Array(expectedOutputSize);
  let outPos = 0;

  let bytePos = 2;
  let bitPos = 0;

  const readBits = (count: number): number => {
    let val = 0;
    for (let i = 0; i < count; i++) {
      if (bytePos >= zlibBytes.length - 4) {
        throw new Error('Fim inesperado dos dados comprimidos no PNG.');
      }
      const bit = ((zlibBytes[bytePos] ?? 0) >>> bitPos) & 1;
      val |= bit << i;
      bitPos++;
      if (bitPos === 8) {
        bitPos = 0;
        bytePos++;
      }
    }
    return val;
  };

  const alignToByte = () => {
    if (bitPos !== 0) {
      bitPos = 0;
      bytePos++;
    }
  };

  interface HuffmanTable {
    counts: Uint16Array;
    symbols: Uint16Array;
  }

  const buildHuffman = (lengths: number[]): HuffmanTable => {
    const counts = new Uint16Array(16);
    for (const len of lengths) {
      if (len > 0) counts[len] = (counts[len] ?? 0) + 1;
    }
    const offsets = new Uint16Array(16);
    let total = 0;
    for (let i = 1; i <= 15; i++) {
      offsets[i] = total;
      total += counts[i] ?? 0;
    }
    const symbols = new Uint16Array(total);
    for (let sym = 0; sym < lengths.length; sym++) {
      const len = lengths[sym] ?? 0;
      if (len > 0) {
        const idx = offsets[len]!;
        symbols[idx] = sym;
        offsets[len] = idx + 1;
      }
    }
    return { counts, symbols };
  };

  const decodeSymbol = (table: HuffmanTable): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= 15; len++) {
      code |= readBits(1);
      const count = table.counts[len] ?? 0;
      if (code - count < first) {
        return table.symbols[index + (code - first)] ?? 0;
      }
      index += count;
      first += count;
      first <<= 1;
      code <<= 1;
    }
    throw new Error('Código Huffman inválido no fluxo PNG.');
  };

  const LENGTH_BASE = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115,
    131, 163, 195, 227, 258,
  ];
  const LENGTH_EXTRA = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ];
  const DIST_BASE = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
    2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
  ];
  const DIST_EXTRA = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12,
    13, 13,
  ];

  let isFinalBlock = 0;
  do {
    isFinalBlock = readBits(1);
    const btype = readBits(2);

    if (btype === 0) {
      alignToByte();
      if (bytePos + 4 > zlibBytes.length - 4) {
        throw new Error('Bloco stored PNG truncado.');
      }
      const len = (zlibBytes[bytePos] ?? 0) | ((zlibBytes[bytePos + 1] ?? 0) << 8);
      const nlen = (zlibBytes[bytePos + 2] ?? 0) | ((zlibBytes[bytePos + 3] ?? 0) << 8);
      bytePos += 4;
      if ((len ^ 0xffff) !== nlen) {
        throw new Error('Corrupção detectada em bloco stored do PNG (LEN/NLEN inválido).');
      }
      if (outPos + len > out.length) {
        throw new Error('Dados descomprimidos do PNG excedem o tamanho das scanlines.');
      }
      out.set(zlibBytes.subarray(bytePos, bytePos + len), outPos);
      bytePos += len;
      outPos += len;
    } else if (btype === 1 || btype === 2) {
      let litLenTable: HuffmanTable;
      let distTable: HuffmanTable;

      if (btype === 1) {
        const litLengths: number[] = [];
        for (let i = 0; i <= 143; i++) litLengths.push(8);
        for (let i = 144; i <= 255; i++) litLengths.push(9);
        for (let i = 256; i <= 279; i++) litLengths.push(7);
        for (let i = 280; i <= 287; i++) litLengths.push(8);
        const distLengths = new Array<number>(32).fill(5);
        litLenTable = buildHuffman(litLengths);
        distTable = buildHuffman(distLengths);
      } else {
        const hlit = readBits(5) + 257;
        const hdist = readBits(5) + 1;
        const hclen = readBits(4) + 4;
        const order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
        const codeLengths = new Array<number>(19).fill(0);
        for (let i = 0; i < hclen; i++) {
          codeLengths[order[i]!] = readBits(3);
        }
        const codeLenTable = buildHuffman(codeLengths);
        const allLengths: number[] = [];
        while (allLengths.length < hlit + hdist) {
          const sym = decodeSymbol(codeLenTable);
          if (sym <= 15) {
            allLengths.push(sym);
          } else if (sym === 16) {
            const repeat = readBits(2) + 3;
            const prev = allLengths[allLengths.length - 1] ?? 0;
            for (let r = 0; r < repeat; r++) allLengths.push(prev);
          } else if (sym === 17) {
            const repeat = readBits(3) + 3;
            for (let r = 0; r < repeat; r++) allLengths.push(0);
          } else {
            const repeat = readBits(7) + 11;
            for (let r = 0; r < repeat; r++) allLengths.push(0);
          }
        }
        litLenTable = buildHuffman(allLengths.slice(0, hlit));
        distTable = buildHuffman(allLengths.slice(hlit, hlit + hdist));
      }

      for (;;) {
        const sym = decodeSymbol(litLenTable);
        if (sym === 256) break;
        if (sym < 256) {
          if (outPos >= out.length) {
            throw new Error('Overflow de scanline ao decodificar PNG.');
          }
          out[outPos++] = sym;
        } else {
          const lenIdx = sym - 257;
          const length = (LENGTH_BASE[lenIdx] ?? 0) + readBits(LENGTH_EXTRA[lenIdx] ?? 0);
          const distSym = decodeSymbol(distTable);
          const dist = (DIST_BASE[distSym] ?? 0) + readBits(DIST_EXTRA[distSym] ?? 0);
          if (dist <= 0 || outPos - dist < 0 || outPos + length > out.length) {
            throw new Error('Distância LZ77 inválida no fluxo PNG.');
          }
          for (let k = 0; k < length; k++) {
            out[outPos] = out[outPos - dist]!;
            outPos++;
          }
        }
      }
    } else {
      throw new Error('Bloco DEFLATE com tipo reservado inválido (BTYPE=11).');
    }
  } while (isFinalBlock === 0);

  if (outPos !== expectedOutputSize) {
    throw new Error(
      `Tamanho de dados descomprimidos do PNG (${outPos}) difere do esperado (${expectedOutputSize}).`
    );
  }

  return out;
}

/**
 * Decodifica e valida um arquivo PNG para um PixelBuffer RGBA (RF-081).
 */
export function decodePng(pngBytes: Uint8Array): PixelBuffer {
  if (!pngBytes || pngBytes.length < 33) {
    throw new Error('Arquivo PNG inválido ou truncado.');
  }

  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (pngBytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error('Assinatura PNG inválida: o arquivo não é um PNG válido.');
    }
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let ihdrFound = false;
  let iendFound = false;
  const idatParts: Uint8Array[] = [];

  while (offset + 12 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset);
    const type = String.fromCharCode(
      pngBytes[offset + 4] ?? 0,
      pngBytes[offset + 5] ?? 0,
      pngBytes[offset + 6] ?? 0,
      pngBytes[offset + 7] ?? 0
    );

    const chunkEnd = offset + 8 + length;
    if (chunkEnd + 4 > pngBytes.length) {
      throw new Error(`Chunk PNG "${type}" truncado.`);
    }

    const expectedCrc = readUint32BE(pngBytes, chunkEnd);
    const actualCrc = computeCrc32(pngBytes.subarray(offset + 4, chunkEnd));
    if (expectedCrc !== actualCrc) {
      throw new Error(`Corrupção detectada no chunk PNG "${type}": CRC32 inválido.`);
    }

    const payload = pngBytes.subarray(offset + 8, chunkEnd);

    if (type === 'IHDR') {
      if (payload.length !== 13) {
        throw new Error('Chunk IHDR do PNG com tamanho inválido.');
      }
      width = readUint32BE(payload, 0);
      height = readUint32BE(payload, 4);
      bitDepth = payload[8] ?? 0;
      colorType = payload[9] ?? 0;
      interlace = payload[12] ?? 0;
      ihdrFound = true;
    } else if (type === 'IDAT') {
      idatParts.push(payload);
    } else if (type === 'IEND') {
      iendFound = true;
      break;
    }

    offset = chunkEnd + 4;
  }

  if (!ihdrFound || !iendFound || idatParts.length === 0) {
    throw new Error('Estrutura PNG incompleta (IHDR, IDAT ou IEND ausente).');
  }

  validateBufferDimensions(width, height);

  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2) || interlace !== 0) {
    throw new Error(
      `Formato PNG não suportado diretamente (bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}). Use PNG RGB/RGBA 8-bit não entrelaçado.`
    );
  }

  const totalIdatLength = idatParts.reduce((acc, part) => acc + part.length, 0);
  const combinedIdat = new Uint8Array(totalIdatLength);
  let idatOffset = 0;
  for (const part of idatParts) {
    combinedIdat.set(part, idatOffset);
    idatOffset += part.length;
  }

  const bytesPerPixel = colorType === 6 ? 4 : 3;
  const rowBytes = width * bytesPerPixel;
  const expectedScanlinesBytes = height * (1 + rowBytes);
  const rawScanlines = inflateZlibStream(combinedIdat, expectedScanlinesBytes);

  const outBuffer = createPixelBuffer(width, height);
  const prevRow = new Uint8Array(rowBytes);
  const currRow = new Uint8Array(rowBytes);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + rowBytes);
    const filterType = rawScanlines[rowStart] ?? 0;

    for (let i = 0; i < rowBytes; i++) {
      const rawByte = rawScanlines[rowStart + 1 + i] ?? 0;
      const a = i >= bytesPerPixel ? (currRow[i - bytesPerPixel] ?? 0) : 0;
      const b = prevRow[i] ?? 0;
      const c = i >= bytesPerPixel ? (prevRow[i - bytesPerPixel] ?? 0) : 0;

      if (filterType === 0) {
        currRow[i] = rawByte;
      } else if (filterType === 1) {
        currRow[i] = (rawByte + a) & 0xff;
      } else if (filterType === 2) {
        currRow[i] = (rawByte + b) & 0xff;
      } else if (filterType === 3) {
        currRow[i] = (rawByte + Math.floor((a + b) / 2)) & 0xff;
      } else if (filterType === 4) {
        currRow[i] = (rawByte + paethPredictor(a, b, c)) & 0xff;
      } else {
        throw new Error(`Tipo de filtro PNG desconhecido (${filterType}) na linha ${y}.`);
      }
    }

    for (let x = 0; x < width; x++) {
      const srcIdx = x * bytesPerPixel;
      const dstIdx = getPixelIndex(width, x, y);
      outBuffer.data[dstIdx] = currRow[srcIdx] ?? 0;
      outBuffer.data[dstIdx + 1] = currRow[srcIdx + 1] ?? 0;
      outBuffer.data[dstIdx + 2] = currRow[srcIdx + 2] ?? 0;
      outBuffer.data[dstIdx + 3] = colorType === 6 ? (currRow[srcIdx + 3] ?? 255) : 255;
    }

    prevRow.set(currRow);
  }

  return outBuffer;
}
