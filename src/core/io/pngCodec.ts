import {
  createPixelBuffer,
  getPixelIndex,
  validateBufferDimensions,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import { computeCrc32 } from './pxforgeFormat';
import { computeAdler32, deflateZlib, inflateZlib } from './zlibCodec';

export { computeAdler32 };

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

  const zlibData = deflateZlib(rawScanlines);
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
  const rawScanlines = inflateZlib(combinedIdat, expectedScanlinesBytes);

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
