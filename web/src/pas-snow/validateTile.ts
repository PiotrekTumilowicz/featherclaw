/** Te same reguły co validate.mjs z pakietu v4 — UI przed wysłaniem na serwer. */
export function checkTile(bytes: ArrayBuffer | Uint8Array): true {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  if (
    u.length < 33 ||
    u.length > 262144 ||
    ![137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82].every(
      (v, i) => u[i] === v,
    )
  ) {
    throw new Error('Wybierz PNG do 256 KB.')
  }
  const d = new DataView(u.buffer, u.byteOffset, u.byteLength)
  const w = d.getUint32(16)
  const h = d.getUint32(20)
  if (w !== 32 || h !== 32) {
    throw new Error('Wymagane 32 × 32 px. Plik ma ' + w + ' × ' + h + ' px.')
  }
  for (let p = 8; p + 12 <= u.length; ) {
    const n = d.getUint32(p)
    const tag = String.fromCharCode(...u.slice(p + 4, p + 8))
    if (tag === 'acTL') throw new Error('Wybierz statyczny PNG.')
    p += 12 + n
    if (tag === 'IEND' && p === u.length && n === 0) return true
  }
  throw new Error('Uszkodzony PNG.')
}
