/**
 * Codec Zlib RFC-1950 / DEFLATE RFC-1951 puro em TypeScript (síncrono, zero dependências externas).
 * - Compressão: LZ77 hash-chain + Fixed Huffman (BTYPE=01) com fallback automático para stored (BTYPE=00).
 * - Descompressão: Suporte integral a stored (BTYPE=00), Fixed Huffman (BTYPE=01) e Dynamic Huffman (BTYPE=10),
 *   com verificação de cabeçalho RFC-1950 e checksum Adler-32.
 * 100% interoperável com `dart:io` (`ZLibCodec`) e `node:zlib`.
 */

const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
] as const;

const LENGTH_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
] as const;

const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
  3073, 4097, 6145, 8193, 12289, 16385, 24577,
] as const;

const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
] as const;

export function computeAdler32(data: Uint8Array | Uint8ClampedArray): number {
  const MOD_ADLER = 65521;
  let a = 1;
  let b = 0;
  for (let i = 0; i < data.length; i++) {
    a = (a + (data[i] ?? 0)) % MOD_ADLER;
    b = (b + a) % MOD_ADLER;
  }
  return ((b << 16) | a) >>> 0;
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

function reverseBits(value: number, bitCount: number): number {
  let out = 0;
  let v = value;
  for (let i = 0; i < bitCount; i++) {
    out = (out << 1) | (v & 1);
    v >>>= 1;
  }
  return out;
}

// Tabelas pré-calculadas para códigos Fixed Huffman (RFC-1951 §3.2.6) já revertidos para escrita LSB-first
const FIXED_LIT_CODES = new Uint16Array(288);
const FIXED_LIT_BITS = new Uint8Array(288);
for (let sym = 0; sym <= 143; sym++) {
  FIXED_LIT_CODES[sym] = reverseBits(0x30 + sym, 8);
  FIXED_LIT_BITS[sym] = 8;
}
for (let sym = 144; sym <= 255; sym++) {
  FIXED_LIT_CODES[sym] = reverseBits(0x190 + (sym - 144), 9);
  FIXED_LIT_BITS[sym] = 9;
}
for (let sym = 256; sym <= 279; sym++) {
  FIXED_LIT_CODES[sym] = reverseBits(sym - 256, 7);
  FIXED_LIT_BITS[sym] = 7;
}
for (let sym = 280; sym <= 287; sym++) {
  FIXED_LIT_CODES[sym] = reverseBits(0xc0 + (sym - 280), 8);
  FIXED_LIT_BITS[sym] = 8;
}

const FIXED_DIST_CODES = new Uint8Array(32);
for (let d = 0; d < 32; d++) {
  FIXED_DIST_CODES[d] = reverseBits(d, 5);
}

/**
 * Empacota dados em blocos Zlib stored (BTYPE=00) válidos segundo RFC-1950.
 */
export function wrapZlibStored(raw: Uint8Array | Uint8ClampedArray): Uint8Array {
  const maxBlockSize = 65535;
  const numBlocks = Math.max(1, Math.ceil(raw.length / maxBlockSize));
  const totalLength = 2 + numBlocks * 5 + raw.length + 4;
  const out = new Uint8Array(totalLength);

  out[0] = 0x78;
  out[1] = 0x01;

  let offset = 2;
  for (let b = 0; b < numBlocks; b++) {
    const start = b * maxBlockSize;
    const end = Math.min(start + maxBlockSize, raw.length);
    const len = end - start;
    const isFinal = b === numBlocks - 1 ? 1 : 0;

    out[offset++] = isFinal;
    out[offset++] = len & 0xff;
    out[offset++] = (len >>> 8) & 0xff;
    const nlen = ~len & 0xffff;
    out[offset++] = nlen & 0xff;
    out[offset++] = (nlen >>> 8) & 0xff;

    out.set(raw.subarray(start, end), offset);
    offset += len;
  }

  writeUint32BE(out, offset, computeAdler32(raw));
  return out;
}

/**
 * Comprime um buffer de bytes em formato Zlib RFC-1950 utilizando DEFLATE Fixed Huffman + LZ77.
 * Se a entrada for incompressível (ex.: ruído aleatório minúsculo), usa fallback para bloco stored.
 */
export function deflateZlib(raw: Uint8Array | Uint8ClampedArray): Uint8Array {
  const n = raw.length;
  if (n === 0) {
    return wrapZlibStored(raw);
  }

  // Buffer de saída cresce dinamicamente conforme necessário
  let capacity = Math.max(64, n + 32);
  let out = new Uint8Array(capacity);
  out[0] = 0x78; // CMF: DEFLATE 32K window
  out[1] = 0x9c; // FLG: default compression, (0x78*256 + 0x9C) % 31 == 0
  let bytePos = 2;
  let bitBuf = 0;
  let bitCount = 0;

  const ensureCapacity = (extra: number) => {
    if (bytePos + extra <= capacity) return;
    capacity = Math.max(capacity * 2, bytePos + extra + 64);
    const next = new Uint8Array(capacity);
    next.set(out.subarray(0, bytePos), 0);
    out = next;
  };

  const writeBits = (val: number, count: number) => {
    bitBuf |= val << bitCount;
    bitCount += count;
    while (bitCount >= 8) {
      ensureCapacity(8);
      out[bytePos++] = bitBuf & 0xff;
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  };

  // Cabeçalho do bloco DEFLATE único: BFINAL = 1, BTYPE = 01 (Fixed Huffman)
  writeBits(1, 1);
  writeBits(1, 2);

  // Hash-chain LZ77 (janela de 32 KB)
  const WINDOW_MASK = 0x7fff;
  const HASH_SIZE = 32768;
  const HASH_MASK = HASH_SIZE - 1;
  const head = new Int32Array(HASH_SIZE).fill(-1);
  const prev = new Int32Array(32768).fill(-1);
  const MAX_CHAIN = 28;
  const MAX_MATCH = 258;

  const hash3 = (i: number): number =>
    ((((raw[i] ?? 0) << 10) ^ ((raw[i + 1] ?? 0) << 5) ^ (raw[i + 2] ?? 0)) * 2654435761 >>> 17) &
    HASH_MASK;

  let pos = 0;
  while (pos < n) {
    let bestLen = 0;
    let bestDist = 0;

    if (pos + 2 < n) {
      const h = hash3(pos);
      let candidate = head[h]!;
      let chainSteps = 0;

      while (candidate !== -1 && pos - candidate <= 32768 && chainSteps < MAX_CHAIN) {
        if (
          raw[candidate] === raw[pos] &&
          raw[candidate + 1] === raw[pos + 1] &&
          raw[candidate + 2] === raw[pos + 2]
        ) {
          let matchLen = 3;
          const limit = Math.min(MAX_MATCH, n - pos);
          while (matchLen < limit && raw[candidate + matchLen] === raw[pos + matchLen]) {
            matchLen++;
          }
          if (matchLen > bestLen) {
            bestLen = matchLen;
            bestDist = pos - candidate;
            if (bestLen >= 128) break;
          }
        }
        const nextCand = prev[candidate & WINDOW_MASK]!;
        if (nextCand >= candidate) break;
        candidate = nextCand;
        chainSteps++;
      }

      prev[pos & WINDOW_MASK] = head[h]!;
      head[h] = pos;
    }

    if (bestLen >= 3) {
      // Emite símbolo de comprimento (257..285)
      let lenIdx = 0;
      for (let i = LENGTH_BASE.length - 1; i >= 0; i--) {
        if (bestLen >= LENGTH_BASE[i]!) {
          lenIdx = i;
          break;
        }
      }
      const lenSym = 257 + lenIdx;
      writeBits(FIXED_LIT_CODES[lenSym]!, FIXED_LIT_BITS[lenSym]!);
      const lenExtra = LENGTH_EXTRA[lenIdx]!;
      if (lenExtra > 0) {
        writeBits(bestLen - LENGTH_BASE[lenIdx]!, lenExtra);
      }

      // Emite símbolo de distância (0..29)
      let distIdx = 0;
      for (let i = DIST_BASE.length - 1; i >= 0; i--) {
        if (bestDist >= DIST_BASE[i]!) {
          distIdx = i;
          break;
        }
      }
      writeBits(FIXED_DIST_CODES[distIdx]!, 5);
      const distExtra = DIST_EXTRA[distIdx]!;
      if (distExtra > 0) {
        writeBits(bestDist - DIST_BASE[distIdx]!, distExtra);
      }

      // Atualiza tabela hash para os bytes pulados (mantendo alta razão de compressão)
      const endPos = pos + bestLen;
      pos++;
      while (pos < endPos) {
        if (pos + 2 < n) {
          const h = hash3(pos);
          prev[pos & WINDOW_MASK] = head[h]!;
          head[h] = pos;
        }
        pos++;
      }
    } else {
      const lit = raw[pos]!;
      writeBits(FIXED_LIT_CODES[lit]!, FIXED_LIT_BITS[lit]!);
      pos++;
    }
  }

  // Símbolo End-of-Block (256)
  writeBits(FIXED_LIT_CODES[256]!, FIXED_LIT_BITS[256]!);

  if (bitCount > 0) {
    ensureCapacity(1);
    out[bytePos++] = bitBuf & 0xff;
  }

  ensureCapacity(4);
  writeUint32BE(out, bytePos, computeAdler32(raw));
  bytePos += 4;

  // Fallback para stored se a compressão não economizar espaço
  const storedSize = 2 + Math.ceil(n / 65535) * 5 + n + 4;
  if (bytePos >= storedSize) {
    return wrapZlibStored(raw);
  }

  return out.subarray(0, bytePos);
}

/**
 * Descomprime um fluxo Zlib (RFC-1950 / RFC-1951) suportando blocos stored (BTYPE=00),
 * Fixed Huffman (BTYPE=01) e Dynamic Huffman (BTYPE=10), com validação de cabeçalho e Adler-32.
 */
export function inflateZlib(
  zlibBytes: Uint8Array | Uint8ClampedArray,
  expectedOutputSize?: number
): Uint8Array {
  if (zlibBytes.length < 6) {
    throw new Error('Fluxo Zlib truncado ou inválido.');
  }

  const cmf = zlibBytes[0]!;
  const flg = zlibBytes[1]!;
  if ((cmf & 0x0f) !== 8 || ((cmf << 8) + flg) % 31 !== 0) {
    throw new Error('Cabeçalho Zlib inválido nos dados comprimidos.');
  }

  let outCapacity = expectedOutputSize && expectedOutputSize > 0 ? expectedOutputSize : Math.max(256, zlibBytes.length * 4);
  let out = new Uint8Array(outCapacity);
  let outPos = 0;

  const ensureOutCapacity = (extra: number) => {
    if (outPos + extra <= outCapacity) return;
    if (expectedOutputSize !== undefined) {
      throw new Error('Dados descomprimidos excedem o tamanho esperado do buffer.');
    }
    outCapacity = Math.max(outCapacity * 2, outPos + extra + 1024);
    const next = new Uint8Array(outCapacity);
    next.set(out.subarray(0, outPos), 0);
    out = next;
  };

  let bytePos = 2;
  let bitPos = 0;
  const streamEnd = zlibBytes.length - 4;

  const readBits = (count: number): number => {
    let val = 0;
    for (let i = 0; i < count; i++) {
      if (bytePos >= streamEnd) {
        throw new Error('Fim inesperado dos dados comprimidos Zlib.');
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
    throw new Error('Código Huffman inválido no fluxo Zlib.');
  };

  let isFinalBlock = 0;
  do {
    isFinalBlock = readBits(1);
    const btype = readBits(2);

    if (btype === 0) {
      alignToByte();
      if (bytePos + 4 > streamEnd) {
        throw new Error('Bloco stored Zlib truncado.');
      }
      const len = (zlibBytes[bytePos] ?? 0) | ((zlibBytes[bytePos + 1] ?? 0) << 8);
      const nlen = (zlibBytes[bytePos + 2] ?? 0) | ((zlibBytes[bytePos + 3] ?? 0) << 8);
      bytePos += 4;
      if ((len ^ 0xffff) !== nlen) {
        throw new Error('Corrupção detectada em bloco stored Zlib (LEN/NLEN inválido).');
      }
      if (bytePos + len > streamEnd) {
        throw new Error('Dados stored Zlib truncados.');
      }
      ensureOutCapacity(len);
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
            const prevLen = allLengths[allLengths.length - 1] ?? 0;
            for (let r = 0; r < repeat; r++) allLengths.push(prevLen);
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
          ensureOutCapacity(1);
          out[outPos++] = sym;
        } else {
          const lenIdx = sym - 257;
          const length = (LENGTH_BASE[lenIdx] ?? 0) + readBits(LENGTH_EXTRA[lenIdx] ?? 0);
          const distSym = decodeSymbol(distTable);
          const dist = (DIST_BASE[distSym] ?? 0) + readBits(DIST_EXTRA[distSym] ?? 0);
          if (dist <= 0 || outPos - dist < 0) {
            throw new Error('Distância LZ77 inválida no fluxo Zlib.');
          }
          ensureOutCapacity(length);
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

  if (expectedOutputSize !== undefined && outPos !== expectedOutputSize) {
    throw new Error(
      `Tamanho de dados descomprimidos (${outPos}) difere do esperado (${expectedOutputSize}).`
    );
  }

  const finalSlice = out.subarray(0, outPos);
  const expectedAdler = readUint32BE(
    zlibBytes instanceof Uint8Array ? zlibBytes : new Uint8Array(zlibBytes),
    zlibBytes.length - 4
  );
  const actualAdler = computeAdler32(finalSlice);
  if (actualAdler !== expectedAdler) {
    throw new Error(
      `Checksum Adler-32 inválido no fluxo Zlib (esperado ${expectedAdler.toString(16)}, obtido ${actualAdler.toString(16)}).`
    );
  }

  return finalSlice;
}
