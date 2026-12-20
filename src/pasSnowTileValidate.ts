/**
 * Walidacja kafelka mapy: statyczny PNG 32×32, do 256 KiB.
 * checkTile = reguły z pakietu v4 (nagłówek + brak acTL + IEND).
 * decodePng32 = pełne zdekodowanie IDAT, jedna klatka, dokładny raster.
 */
import { inflateSync } from "node:zlib";

export function checkTile(bytes: Uint8Array): true {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (
    u.length < 33 ||
    u.length > 262144 ||
    ![137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82].every(
      (v, i) => u[i] === v,
    )
  ) {
    throw new Error("Wybierz PNG do 256 KB.");
  }
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength);
  const w = d.getUint32(16);
  const h = d.getUint32(20);
  if (w !== 32 || h !== 32) {
    throw new Error("Wymagane 32 × 32 px. Plik ma " + w + " × " + h + " px.");
  }
  for (let p = 8; p + 12 <= u.length; ) {
    const n = d.getUint32(p);
    const tag = String.fromCharCode(...u.slice(p + 4, p + 8));
    if (tag === "acTL") throw new Error("Wybierz statyczny PNG.");
    p += 12 + n;
    if (tag === "IEND" && p === u.length && n === 0) return true;
  }
  throw new Error("Uszkodzony PNG.");
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Pełne dekodowanie: IHDR, inflate, unfilter, 32×32, bez animacji. */
export function decodePng32(bytes: Uint8Array): { width: 32; height: 32 } {
  checkTile(bytes);
  const u = bytes;
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength);
  let p = 8;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat: Buffer[] = [];
  let sawIend = false;
  while (p + 12 <= u.length) {
    const n = d.getUint32(p);
    const tag = String.fromCharCode(...u.slice(p + 4, p + 8));
    const start = p + 8;
    const end = start + n;
    if (end + 4 > u.length) throw new Error("Uszkodzony PNG.");
    if (tag === "IHDR") {
      bitDepth = u[start + 8]!;
      colorType = u[start + 9]!;
      const compression = u[start + 10]!;
      const filter = u[start + 11]!;
      interlace = u[start + 12]!;
      if (compression !== 0 || filter !== 0) throw new Error("Uszkodzony PNG.");
    } else if (tag === "IDAT") {
      idat.push(Buffer.from(u.slice(start, end)));
    } else if (tag === "IEND") {
      sawIend = true;
      break;
    }
    p = end + 4;
  }
  if (!sawIend || idat.length === 0) throw new Error("Uszkodzony PNG.");
  if (interlace !== 0) throw new Error("Wybierz statyczny PNG bez przeplotu.");
  if (bitDepth !== 8) throw new Error("Wymagany PNG 8-bit.");
  const channels =
    colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : colorType === 6 ? 4 : 0;
  if (!channels) throw new Error("Nieobsługiwany PNG.");
  let inflated: Buffer;
  try {
    inflated = inflateSync(Buffer.concat(idat));
  } catch {
    throw new Error("Uszkodzony PNG.");
  }
  const stride = 32 * channels;
  const expected = (stride + 1) * 32;
  if (inflated.length !== expected) throw new Error("Uszkodzony PNG.");
  const prev = Buffer.alloc(stride);
  const row = Buffer.alloc(stride);
  let off = 0;
  for (let y = 0; y < 32; y++) {
    const filter = inflated[off++]!;
    inflated.copy(row, 0, off, off + stride);
    off += stride;
    for (let i = 0; i < stride; i++) {
      const raw = row[i]!;
      const a = i >= channels ? row[i - channels]! : 0;
      const b = prev[i]!;
      const c = i >= channels ? prev[i - channels]! : 0;
      let val = raw;
      if (filter === 1) val = (raw + a) & 255;
      else if (filter === 2) val = (raw + b) & 255;
      else if (filter === 3) val = (raw + Math.floor((a + b) / 2)) & 255;
      else if (filter === 4) val = (raw + paeth(a, b, c)) & 255;
      else if (filter !== 0) throw new Error("Uszkodzony PNG.");
      row[i] = val;
    }
    row.copy(prev);
  }
  return { width: 32, height: 32 };
}
