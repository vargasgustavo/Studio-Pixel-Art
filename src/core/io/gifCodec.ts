import { colorDistancePerceptual } from '../palettes/paletteFormats';
import {
  clearPixelBuffer,
  clonePixelBuffer,
  createPixelBuffer,
  getPixel,
  setPixel,
  type PixelBuffer,
} from '../raster/pixelBuffer';
import type { RGBA } from '../types';

export const GIF89A_SIGNATURE = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]); // "GIF89a"

export interface GifFrameInput {
  buffer: PixelBuffer;
  durationMs: number;
}

export interface DecodedGifInspection {
  signature: string;
  width: number;
  height: number;
  frameCount: number;
  frameDelaysCs: number[]; // centésimos de segundo (1 cs = 10 ms)
  loopEnabled: boolean;
}

function writeUint16LE(out: number[], value: number): void {
  out.push(value & 0xff, (value >>> 8) & 0xff);
}

/**
 * Constrói uma tabela global de 256 entradas RGB para o GIF89a:
 * - Índice 0 é reservado para pixels transparentes (alpha < 128).
 * - Índices 1..255 armazenam até 255 cores opacas presentes nos frames.
 */
function buildGlobalColorTable(frames: readonly GifFrameInput[]): {
  tableBytes: Uint8Array;
  paletteColors: RGBA[];
} {
  const freqMap = new Map<string, { color: RGBA; count: number }>();

  for (const frame of frames) {
    const { buffer } = frame;
    for (let y = 0; y < buffer.height; y++) {
      for (let x = 0; x < buffer.width; x++) {
        const px = getPixel(buffer, x, y);
        if (px.a < 128) continue;
        const key = `${px.r},${px.g},${px.b}`;
        const existing = freqMap.get(key);
        if (existing) {
          existing.count++;
        } else {
          freqMap.set(key, { color: { r: px.r, g: px.g, b: px.b, a: 255 }, count: 1 });
        }
      }
    }
  }

  const sorted = Array.from(freqMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 255)
    .map((e) => e.color);

  const tableBytes = new Uint8Array(256 * 3);
  // Índice 0 = transparente (0, 0, 0)
  for (let i = 0; i < sorted.length; i++) {
    const c = sorted[i]!;
    const offset = (i + 1) * 3;
    tableBytes[offset] = c.r;
    tableBytes[offset + 1] = c.g;
    tableBytes[offset + 2] = c.b;
  }

  return { tableBytes, paletteColors: sorted };
}

function mapBufferToColorIndices(
  buffer: PixelBuffer,
  paletteColors: readonly RGBA[]
): Uint8Array {
  const total = buffer.width * buffer.height;
  const indices = new Uint8Array(total);
  const cache = new Map<string, number>();

  for (let i = 0; i < paletteColors.length; i++) {
    const c = paletteColors[i]!;
    cache.set(`${c.r},${c.g},${c.b}`, i + 1);
  }

  for (let y = 0; y < buffer.height; y++) {
    for (let x = 0; x < buffer.width; x++) {
      const px = getPixel(buffer, x, y);
      const pixelIdx = y * buffer.width + x;
      if (px.a < 128 || paletteColors.length === 0) {
        indices[pixelIdx] = 0; // Transparente
        continue;
      }

      const key = `${px.r},${px.g},${px.b}`;
      const exact = cache.get(key);
      if (exact !== undefined) {
        indices[pixelIdx] = exact;
        continue;
      }

      let bestIdx = 1;
      let bestDist = Infinity;
      for (let i = 0; i < paletteColors.length; i++) {
        const d = colorDistancePerceptual(px, paletteColors[i]!);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i + 1;
        }
      }
      cache.set(key, bestIdx);
      indices[pixelIdx] = bestIdx;
    }
  }

  return indices;
}

/**
 * Codifica índices de cor (0..255) em blocos LZW compatíveis com GIF89a (minCodeSize = 8).
 */
function encodeGifLzwSubBlocks(indices: Uint8Array): number[] {
  const minCodeSize = 8;
  const clearCode = 1 << minCodeSize; // 256
  const endOfInformationCode = clearCode + 1; // 257

  const outBytes: number[] = [minCodeSize];
  const bitSubBlocks: number[] = [];

  let curAccum = 0;
  let curBits = 0;

  const emitCode = (code: number, codeSize: number) => {
    curAccum |= code << curBits;
    curBits += codeSize;
    while (curBits >= 8) {
      bitSubBlocks.push(curAccum & 0xff);
      curAccum >>>= 8;
      curBits -= 8;
    }
  };

  let codeSize = minCodeSize + 1; // 9 bits
  let nextCode = endOfInformationCode + 1; // 258
  let dictionary = new Map<string, number>();

  emitCode(clearCode, codeSize);

  if (indices.length > 0) {
    let prefix = String(indices[0]!);

    for (let i = 1; i < indices.length; i++) {
      const k = indices[i]!;
      const combined = `${prefix},${k}`;
      const existingCode = dictionary.get(combined);

      if (existingCode !== undefined) {
        prefix = combined;
      } else {
        const prefixCode = prefix.includes(',')
          ? dictionary.get(prefix)!
          : Number(prefix);
        emitCode(prefixCode, codeSize);

        if (nextCode < 4096) {
          dictionary.set(combined, nextCode++);
          if (nextCode > 1 << codeSize && codeSize < 12) {
            codeSize++;
          }
        } else {
          emitCode(clearCode, codeSize);
          dictionary = new Map<string, number>();
          codeSize = minCodeSize + 1;
          nextCode = endOfInformationCode + 1;
        }

        prefix = String(k);
      }
    }

    const lastCode = prefix.includes(',') ? dictionary.get(prefix)! : Number(prefix);
    emitCode(lastCode, codeSize);
  }

  emitCode(endOfInformationCode, codeSize);
  if (curBits > 0) {
    bitSubBlocks.push(curAccum & 0xff);
  }

  // Empacota em sub-blocos de no máximo 255 bytes seguidos pelo terminador 0x00
  let pos = 0;
  while (pos < bitSubBlocks.length) {
    const blockLen = Math.min(255, bitSubBlocks.length - pos);
    outBytes.push(blockLen);
    for (let i = 0; i < blockLen; i++) {
      outBytes.push(bitSubBlocks[pos + i]!);
    }
    pos += blockLen;
  }
  outBytes.push(0x00);

  return outBytes;
}

/**
 * Codifica uma lista de quadros com duração individual em milissegundos para um arquivo
 * GIF89a animado completo com suporte a transparência e loop (RF-084, RF-088).
 */
export function encodeAnimatedGif(
  frames: readonly GifFrameInput[],
  loop = true
): Uint8Array {
  if (frames.length === 0) {
    throw new Error('A animação deve possuir pelo menos um frame para exportar GIF.');
  }

  const width = frames[0]!.buffer.width;
  const height = frames[0]!.buffer.height;
  const { tableBytes, paletteColors } = buildGlobalColorTable(frames);

  const bytes: number[] = [];

  // 1. Cabeçalho GIF89a
  for (const b of GIF89A_SIGNATURE) bytes.push(b);

  // 2. Logical Screen Descriptor (7 bytes)
  writeUint16LE(bytes, width);
  writeUint16LE(bytes, height);
  // Packed field: Global Color Table Flag (1) | Color Resolution (7) | Sort (0) | Size of GCT (7 => 256 cores) = 0xF7
  bytes.push(0xf7);
  bytes.push(0x00); // Background Color Index = 0
  bytes.push(0x00); // Pixel Aspect Ratio = 0

  // 3. Global Color Table (768 bytes)
  for (let i = 0; i < tableBytes.length; i++) {
    bytes.push(tableBytes[i]!);
  }

  // 4. Netscape Application Extension para Loop Contínuo
  if (loop) {
    bytes.push(
      0x21,
      0xff,
      0x0b,
      0x4e,
      0x45,
      0x54,
      0x53,
      0x43,
      0x41,
      0x50,
      0x45,
      0x32,
      0x2e,
      0x30, // "NETSCAPE2.0"
      0x03,
      0x01,
      0x00,
      0x00, // Loop infinito
      0x00
    );
  }

  // 5. Quadros da Animação
  for (const frame of frames) {
    // Converte duração de ms para centésimos de segundo (1 cs = 10 ms), mínimo de 2 cs (20 ms)
    const delayCs = Math.max(2, Math.min(65535, Math.round(frame.durationMs / 10)));

    // Graphic Control Extension (8 bytes)
    bytes.push(0x21, 0xf9, 0x04);
    // Packed field: Disposal Method = 2 (Restore to background: 0b00001000) | Transparent Color Flag = 1 (0b00000001) = 0x09
    bytes.push(0x09);
    writeUint16LE(bytes, delayCs);
    bytes.push(0x00); // Transparent Color Index = 0
    bytes.push(0x00); // Block Terminator

    // Image Descriptor (10 bytes)
    bytes.push(0x2c);
    writeUint16LE(bytes, 0); // Left
    writeUint16LE(bytes, 0); // Top
    writeUint16LE(bytes, width);
    writeUint16LE(bytes, height);
    bytes.push(0x00); // No Local Color Table, Not Interlaced

    // LZW Image Data
    const colorIndices = mapBufferToColorIndices(frame.buffer, paletteColors);
    const lzwBlocks = encodeGifLzwSubBlocks(colorIndices);
    for (const b of lzwBlocks) {
      bytes.push(b);
    }
  }

  // 6. GIF Trailer
  bytes.push(0x3b);

  return new Uint8Array(bytes);
}

/**
 * Inspeciona e valida os cabeçalhos, dimensões e durações de quadros de um arquivo GIF89a.
 */
export function inspectGifBinary(gifBytes: Uint8Array): DecodedGifInspection {
  if (gifBytes.length < 14) {
    throw new Error('Arquivo GIF truncado ou inválido.');
  }

  const sig = String.fromCharCode(...gifBytes.subarray(0, 6));
  if (sig !== 'GIF89a' && sig !== 'GIF87a') {
    throw new Error(`Assinatura GIF inválida: "${sig}".`);
  }

  const width = (gifBytes[6] ?? 0) | ((gifBytes[7] ?? 0) << 8);
  const height = (gifBytes[8] ?? 0) | ((gifBytes[9] ?? 0) << 8);
  const packed = gifBytes[10] ?? 0;
  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 3 * (1 << ((packed & 0x07) + 1)) : 0;

  let offset = 13 + gctSize;
  let frameCount = 0;
  const frameDelaysCs: number[] = [];
  let loopEnabled = false;

  while (offset < gifBytes.length) {
    const marker = gifBytes[offset++];
    if (marker === 0x3b) {
      break; // Trailer
    }

    if (marker === 0x21) {
      const label = gifBytes[offset++];
      if (label === 0xf9) {
        // Graphic Control Extension
        const blockSize = gifBytes[offset++] ?? 0;
        if (blockSize === 4) {
          const delayCs = (gifBytes[offset + 1] ?? 0) | ((gifBytes[offset + 2] ?? 0) << 8);
          frameDelaysCs.push(delayCs);
        }
        offset += blockSize + 1;
      } else {
        if (label === 0xff) {
          loopEnabled = true;
        }
        // Pula sub-blocos
        while (offset < gifBytes.length) {
          const subLen = gifBytes[offset++] ?? 0;
          if (subLen === 0) break;
          offset += subLen;
        }
      }
    } else if (marker === 0x2c) {
      frameCount++;
      // Pula Image Descriptor (9 bytes restantes)
      const imgPacked = gifBytes[offset + 8] ?? 0;
      offset += 9;
      if ((imgPacked & 0x80) !== 0) {
        const lctSize = 3 * (1 << ((imgPacked & 0x07) + 1));
        offset += lctSize;
      }
      offset++; // LZW minCodeSize
      while (offset < gifBytes.length) {
        const subLen = gifBytes[offset++] ?? 0;
        if (subLen === 0) break;
        offset += subLen;
      }
    } else {
      break;
    }
  }

  return {
    signature: sig,
    width,
    height,
    frameCount,
    frameDelaysCs,
    loopEnabled,
  };
}

export interface DecodedGifAnimation {
  width: number;
  height: number;
  frames: GifFrameInput[];
}

function lzwDecompressGif(minCodeSize: number, subBlockBytes: Uint8Array, expectedPixels: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;

  const prefix = new Int32Array(4096);
  const suffix = new Uint8Array(4096);
  const pixelStack = new Uint8Array(4096);

  for (let i = 0; i < clearCode; i++) {
    prefix[i] = -1;
    suffix[i] = i;
  }

  const out = new Uint8Array(expectedPixels);
  let outPos = 0;

  let bitPos = 0;
  const totalBits = subBlockBytes.length * 8;
  const readCode = (bits: number): number => {
    if (bitPos + bits > totalBits) return eoiCode;
    let val = 0;
    for (let i = 0; i < bits; i++) {
      const byteIdx = (bitPos + i) >>> 3;
      const bitIdx = (bitPos + i) & 7;
      if (((subBlockBytes[byteIdx] ?? 0) >>> bitIdx) & 1) {
        val |= 1 << i;
      }
    }
    bitPos += bits;
    return val;
  };

  let prevCode = -1;
  let firstChar = 0;

  while (outPos < expectedPixels) {
    const code = readCode(codeSize);
    if (code === eoiCode) break;
    if (code === clearCode) {
      codeSize = minCodeSize + 1;
      nextCode = eoiCode + 1;
      prevCode = -1;
      continue;
    }

    let inCode = code;
    let stackTop = 0;

    if (code >= nextCode) {
      if (prevCode === -1) break;
      pixelStack[stackTop++] = firstChar;
      inCode = prevCode;
    }

    let safety = 0;
    while (inCode >= clearCode && safety < 4096) {
      pixelStack[stackTop++] = suffix[inCode] ?? 0;
      inCode = prefix[inCode] ?? -1;
      if (inCode < 0) break;
      safety++;
    }
    firstChar = suffix[Math.max(0, inCode)] ?? 0;
    pixelStack[stackTop++] = firstChar;

    while (stackTop > 0 && outPos < expectedPixels) {
      out[outPos++] = pixelStack[--stackTop] ?? 0;
    }

    if (prevCode !== -1 && nextCode < 4096) {
      prefix[nextCode] = prevCode;
      suffix[nextCode] = firstChar;
      nextCode++;
      if (nextCode === (1 << codeSize) && codeSize < 12) {
        codeSize++;
      }
    }
    prevCode = code;
  }

  return out;
}

/**
 * Decodifica qualquer arquivo GIF87a / GIF89a animado em quadros RGBA editáveis
 * preservando transparência, delays por frame, interlace e disposal methods (0/1/2/3).
 */
export function decodeAnimatedGif(gifBytes: Uint8Array): DecodedGifAnimation {
  if (gifBytes.length < 14) {
    throw new Error('Arquivo GIF inválido ou corrompido.');
  }
  const sig = String.fromCharCode(...gifBytes.slice(0, 6));
  if (sig !== 'GIF89a' && sig !== 'GIF87a') {
    throw new Error(`Assinatura GIF inválida: "${sig}".`);
  }

  const width = (gifBytes[6] ?? 0) | ((gifBytes[7] ?? 0) << 8);
  const height = (gifBytes[8] ?? 0) | ((gifBytes[9] ?? 0) << 8);
  if (width < 1 || height < 1 || width > 2048 || height > 2048) {
    throw new Error(`Dimensões GIF fora do limite suportado: ${width}×${height}.`);
  }

  const packed = gifBytes[10] ?? 0;
  let offset = 13;

  let globalColorTable: Uint8Array | null = null;
  if ((packed & 0x80) !== 0) {
    const gctCount = 1 << ((packed & 0x07) + 1);
    globalColorTable = gifBytes.slice(offset, offset + gctCount * 3);
    offset += gctCount * 3;
  }

  const canvas = createPixelBuffer(width, height);
  const frames: GifFrameInput[] = [];

  let delayMs = 100;
  let transparentIndex = -1;
  let disposalMethod = 0;

  while (offset < gifBytes.length) {
    const marker = gifBytes[offset++] ?? 0x3b;
    if (marker === 0x3b) break;

    if (marker === 0x21) {
      const label = gifBytes[offset++] ?? 0;
      if (label === 0xf9) {
        const blockSize = gifBytes[offset++] ?? 0;
        if (blockSize === 4) {
          const gcePacked = gifBytes[offset] ?? 0;
          disposalMethod = (gcePacked >>> 2) & 0x07;
          const hasTrans = (gcePacked & 0x01) !== 0;
          const delayCs = (gifBytes[offset + 1] ?? 0) | ((gifBytes[offset + 2] ?? 0) << 8);
          delayMs = Math.max(20, delayCs > 0 ? delayCs * 10 : 100);
          transparentIndex = hasTrans ? (gifBytes[offset + 3] ?? -1) : -1;
        }
        offset += blockSize + 1;
      } else {
        while (offset < gifBytes.length) {
          const subLen = gifBytes[offset++] ?? 0;
          if (subLen === 0) break;
          offset += subLen;
        }
      }
    } else if (marker === 0x2c) {
      const left = (gifBytes[offset] ?? 0) | ((gifBytes[offset + 1] ?? 0) << 8);
      const top = (gifBytes[offset + 2] ?? 0) | ((gifBytes[offset + 3] ?? 0) << 8);
      const imgW = (gifBytes[offset + 4] ?? 0) | ((gifBytes[offset + 5] ?? 0) << 8);
      const imgH = (gifBytes[offset + 6] ?? 0) | ((gifBytes[offset + 7] ?? 0) << 8);
      const imgPacked = gifBytes[offset + 8] ?? 0;
      offset += 9;

      let activeTable = globalColorTable;
      if ((imgPacked & 0x80) !== 0) {
        const lctCount = 1 << ((imgPacked & 0x07) + 1);
        activeTable = gifBytes.slice(offset, offset + lctCount * 3);
        offset += lctCount * 3;
      }
      const interlaced = (imgPacked & 0x40) !== 0;
      const minCodeSize = gifBytes[offset++] ?? 8;

      const chunks: Uint8Array[] = [];
      let totalChunkBytes = 0;
      while (offset < gifBytes.length) {
        const subLen = gifBytes[offset++] ?? 0;
        if (subLen === 0) break;
        const chunk = gifBytes.slice(offset, offset + subLen);
        chunks.push(chunk);
        totalChunkBytes += chunk.length;
        offset += subLen;
      }

      const lzwData = new Uint8Array(totalChunkBytes);
      let pos = 0;
      for (const ch of chunks) {
        lzwData.set(ch, pos);
        pos += ch.length;
      }

      const prevCanvasSnapshot = disposalMethod === 3 ? clonePixelBuffer(canvas) : null;
      const indices = lzwDecompressGif(minCodeSize, lzwData, imgW * imgH);

      const passStarts = interlaced ? [0, 4, 2, 1] : [0];
      const passSteps = interlaced ? [8, 8, 4, 2] : [1];
      let srcRow = 0;

      for (let p = 0; p < passStarts.length; p++) {
        for (let y = passStarts[p]!; y < imgH; y += passSteps[p]!) {
          for (let x = 0; x < imgW; x++) {
            const cIdx = indices[srcRow * imgW + x] ?? 0;
            if (cIdx === transparentIndex || !activeTable) continue;
            const tOff = cIdx * 3;
            if (tOff + 2 >= activeTable.length) continue;
            const dx = left + x;
            const dy = top + y;
            if (dx >= 0 && dy >= 0 && dx < width && dy < height) {
              setPixel(canvas, dx, dy, {
                r: activeTable[tOff] ?? 0,
                g: activeTable[tOff + 1] ?? 0,
                b: activeTable[tOff + 2] ?? 0,
                a: 255,
              });
            }
          }
          srcRow++;
        }
      }

      frames.push({
        buffer: clonePixelBuffer(canvas),
        durationMs: delayMs,
      });

      if (disposalMethod === 2) {
        for (let y = 0; y < imgH; y++) {
          for (let x = 0; x < imgW; x++) {
            const dx = left + x;
            const dy = top + y;
            if (dx >= 0 && dy >= 0 && dx < width && dy < height) {
              setPixel(canvas, dx, dy, { r: 0, g: 0, b: 0, a: 0 });
            }
          }
        }
      } else if (disposalMethod === 3 && prevCanvasSnapshot) {
        canvas.data.set(prevCanvasSnapshot.data);
      }

      // Reset GCE defaults for next frame
      delayMs = 100;
      transparentIndex = -1;
      disposalMethod = 0;
    } else {
      break;
    }
  }

  if (frames.length === 0) {
    clearPixelBuffer(canvas);
    frames.push({ buffer: canvas, durationMs: 100 });
  }

  return { width, height, frames };
}
