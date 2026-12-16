/**
 * Avatary gracza — lokalnie w localStorage (prototyp).
 * Upload: canvas resize ≤128² + JPEG ~0.72 → mały dataURL (nie MB).
 * Docelowo ten sam pipeline po stronie serwera (skalowanie przed zapisem).
 */

export const AVATAR_STORAGE_KEY = 'pas-snow-avatars-v1'
export const AVATAR_MAX_SIDE = 128
export const AVATAR_JPEG_QUALITY = 0.72
/** Odrzuć surowy plik większy niż to (przed skalowaniem). */
export const AVATAR_MAX_UPLOAD_BYTES = 2.5 * 1024 * 1024

/** Presety wyglądu (nie nazwy postaci — te biorą się z Bohaterowie). */
export const AVATAR_PRESETS: { id: string; label: string; src: string }[] = [
  { id: 'sowa', label: 'Portret 1', src: '/avatars/sowa.svg' },
  { id: 'kawa', label: 'Portret 2', src: '/avatars/kawa.svg' },
  { id: 'lis', label: 'Portret 3', src: '/avatars/lis.svg' },
  { id: 'mech', label: 'Portret 4', src: '/avatars/mech.svg' },
]

export type AvatarMap = Record<string, string>

export function loadAvatars(): AvatarMap {
  try {
    const raw = localStorage.getItem(AVATAR_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as AvatarMap
  } catch {
    return {}
  }
}

export function saveAvatars(map: AvatarMap): void {
  try {
    localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* quota — ignoruj w prototypie */
  }
}

export function resolveAvatarSrc(
  map: AvatarMap,
  playerKey: string,
  _fallbackLabel: string,
): string {
  const stored = map[playerKey]
  if (stored) return stored
  // Bez zgadywania po literze (S→sowa myliło z nazwą postaci).
  return AVATAR_PRESETS[0]?.src ?? ''
}

/** Skaluje obraz do kwadratu ≤ maxSide, JPEG dataURL. */
export function resizeImageToAvatar(
  file: File,
  maxSide = AVATAR_MAX_SIDE,
  quality = AVATAR_JPEG_QUALITY,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Wybierz plik obrazu.'))
  }
  if (file.size > AVATAR_MAX_UPLOAD_BYTES) {
    return Promise.reject(
      new Error('Obraz jest za duży (max ~2,5 MB przed skalowaniem).'),
    )
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const side = Math.min(maxSide, Math.max(img.width, img.height))
      const scale = side / Math.max(img.width, img.height)
      const w = Math.max(1, Math.round(img.width * scale))
      const h = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = maxSide
      canvas.height = maxSide
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas niedostępny.'))
        return
      }
      ctx.fillStyle = '#1a1e16'
      ctx.fillRect(0, 0, maxSide, maxSide)
      const dx = Math.floor((maxSide - w) / 2)
      const dy = Math.floor((maxSide - h) / 2)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, dx, dy, w, h)
      // Lekki filtr „stół” — desaturacja + warm tint
      const id = ctx.getImageData(0, 0, maxSide, maxSide)
      const d = id.data
      for (let i = 0; i < d.length; i += 4) {
        const g = 0.3 * d[i] + 0.55 * d[i + 1] + 0.15 * d[i + 2]
        d[i] = Math.min(255, g * 0.92 + 18)
        d[i + 1] = Math.min(255, g * 0.88 + 14)
        d[i + 2] = Math.min(255, g * 0.72 + 8)
      }
      ctx.putImageData(id, 0, 0)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Nie udało się wczytać obrazu.'))
    }
    img.src = url
  })
}
