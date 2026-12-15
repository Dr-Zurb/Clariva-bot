/**
 * QR code as a grid of dark and light squares, for short links.
 *
 * Covers what the prescription needs and no more: text up to 106 bytes, medium
 * error correction (about 15% of the code can be damaged and it still reads).
 * That is QR versions 1 to 6 of ISO/IEC 18004, which need no version bits and
 * have at most one alignment square. A longer text throws; widen the table
 * below before using this for longer text.
 */

interface QrVersion {
  /** Error-correction bytes in each block. */
  ecPerBlock: number;
  blocks: number;
  dataPerBlock: number;
}

/** Index 0 is version 1. Medium error correction. */
const VERSIONS: readonly QrVersion[] = [
  { ecPerBlock: 10, blocks: 1, dataPerBlock: 16 },
  { ecPerBlock: 16, blocks: 1, dataPerBlock: 28 },
  { ecPerBlock: 26, blocks: 1, dataPerBlock: 44 },
  { ecPerBlock: 18, blocks: 2, dataPerBlock: 32 },
  { ecPerBlock: 24, blocks: 2, dataPerBlock: 43 },
  { ecPerBlock: 16, blocks: 4, dataPerBlock: 27 },
];

const FORMAT_GENERATOR = 0x537;
const FORMAT_MASK = 0x5412;

const MASK_COUNT = 8;

/** The eight patterns of the standard. A masked square changes colour. */
function isMasked(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

/** Multiply in the field QR codes use (GF(256), polynomial 0x11D). */
function multiply(a: number, b: number): number {
  let result = 0;
  for (let bit = 7; bit >= 0; bit--) {
    result = (result << 1) ^ ((result >>> 7) * 0x11d);
    result ^= ((b >>> bit) & 1) * a;
  }
  return result;
}

function errorCorrectionDivisor(degree: number): number[] {
  const divisor = new Array<number>(degree).fill(0);
  divisor[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      divisor[j] = multiply(divisor[j]!, root) ^ (divisor[j + 1] ?? 0);
    }
    root = multiply(root, 2);
  }
  return divisor;
}

function errorCorrection(data: readonly number[], divisor: readonly number[]): number[] {
  const remainder = new Array<number>(divisor.length).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder.shift()!;
    remainder.push(0);
    divisor.forEach((coefficient, i) => {
      remainder[i]! ^= multiply(coefficient, factor);
    });
  }
  return remainder;
}

/** Mode, length, text and padding, filling every data byte of the version. */
function dataBytes(text: Uint8Array, capacity: number): number[] {
  const bits: number[] = [];
  const push = (value: number, length: number): void => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4);
  push(text.length, 8);
  text.forEach((byte) => push(byte, 8));
  push(0, Math.min(4, capacity * 8 - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);

  const bytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    bytes.push(bits.slice(i, i + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }
  for (let pad = 0xec; bytes.length < capacity; pad ^= 0xec ^ 0x11) bytes.push(pad);
  return bytes;
}

/** Blocks are interleaved, so one smudge is shared out between them. */
function codewords(text: Uint8Array, version: QrVersion): number[] {
  const data = dataBytes(text, version.blocks * version.dataPerBlock);
  const divisor = errorCorrectionDivisor(version.ecPerBlock);
  const blocks = Array.from({ length: version.blocks }, (_, i) =>
    data.slice(i * version.dataPerBlock, (i + 1) * version.dataPerBlock)
  );
  const corrections = blocks.map((block) => errorCorrection(block, divisor));
  const out: number[] = [];
  for (let i = 0; i < version.dataPerBlock; i++) blocks.forEach((block) => out.push(block[i]!));
  for (let i = 0; i < version.ecPerBlock; i++) corrections.forEach((ec) => out.push(ec[i]!));
  return out;
}

type Grid = boolean[][];

function emptyGrid(size: number): Grid {
  return Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
}

/** Corner squares, timing lines and the alignment square. Marks what is not data. */
function drawFixedParts(dark: Grid, fixed: Grid, versionNumber: number): void {
  const size = dark.length;
  const set = (x: number, y: number, value: boolean): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    dark[y]![x] = value;
    fixed[y]![x] = true;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, ring !== 2 && ring !== 4);
      }
    }
  }
  if (versionNumber > 1) {
    const centre = size - 7;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        set(centre + dx, centre + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }
}

/** Which mask was used, written twice. Level M is 00, so only the mask shows. */
function drawFormat(dark: Grid, fixed: Grid, mask: number): void {
  let remainder = mask;
  for (let i = 0; i < 10; i++)
    remainder = (remainder << 1) ^ ((remainder >>> 9) * FORMAT_GENERATOR);
  const bits = ((mask << 10) | remainder) ^ FORMAT_MASK;
  const bit = (i: number): boolean => ((bits >>> i) & 1) === 1;
  const size = dark.length;
  const set = (x: number, y: number, value: boolean): void => {
    dark[y]![x] = value;
    fixed[y]![x] = true;
  };
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, true);
}

/** Two columns at a time from the right, up then down, skipping the fixed parts. */
function drawData(dark: Grid, fixed: Grid, bytes: readonly number[]): void {
  const size = dark.length;
  let index = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upwards = ((right + 1) & 2) === 0;
    for (let step = 0; step < size; step++) {
      const y = upwards ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (fixed[y]![x]) continue;
        if (index < bytes.length * 8) {
          dark[y]![x] = ((bytes[index >>> 3]! >>> (7 - (index & 7))) & 1) === 1;
        }
        index++;
      }
    }
  }
}

/** How hard a grid is to read. The standard picks the mask with the lowest score. */
function penalty(dark: Grid): number {
  const size = dark.length;
  const columns = dark.map((_, x) => dark.map((row) => row[x]!));
  let score = 0;
  for (const line of [...dark, ...columns]) {
    let run = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === line[i - 1]) {
        run++;
        continue;
      }
      if (run >= 5) score += run - 2;
      run = 1;
    }
    const text = line.map((cell) => (cell ? '1' : '0')).join('');
    for (let i = 0; i + 11 <= size; i++) {
      const part = text.slice(i, i + 11);
      if (part === '10111010000' || part === '00001011101') score += 40;
    }
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const cell = dark[y]![x];
      if (cell === dark[y]![x + 1] && cell === dark[y + 1]![x] && cell === dark[y + 1]![x + 1]) {
        score += 3;
      }
    }
  }
  const darkCount = dark.flat().filter(Boolean).length;
  score += Math.floor(Math.abs(darkCount * 20 - size * size * 10) / (size * size)) * 10;
  return score;
}

/** Rows of squares, true is dark. Leave four light squares around it when drawing. */
export function qrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  // Mode and length take 12 bits, so two bytes of each version are spoken for.
  const index = VERSIONS.findIndex((v) => bytes.length <= v.blocks * v.dataPerBlock - 2);
  if (index < 0) throw new RangeError('Text is too long for this QR code');

  const size = 21 + index * 4;
  const base = emptyGrid(size);
  const fixed = emptyGrid(size);
  drawFixedParts(base, fixed, index + 1);
  drawFormat(base, fixed, 0);
  drawData(base, fixed, codewords(bytes, VERSIONS[index]!));

  let best: Grid = base;
  let bestScore = Infinity;
  for (let mask = 0; mask < MASK_COUNT; mask++) {
    const grid = base.map((row, y) =>
      row.map((cell, x) => cell !== (!fixed[y]![x] && isMasked(mask, x, y)))
    );
    drawFormat(grid, fixed, mask);
    const score = penalty(grid);
    if (score < bestScore) {
      best = grid;
      bestScore = score;
    }
  }
  return best;
}
