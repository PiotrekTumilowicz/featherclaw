import { authHeaders } from '../site/authSession'

export type MapAssetLayer = 'terrain' | 'object'

export type CustomMapAsset = {
  id: string
  name: string
  layer: MapAssetLayer
  group: 'Własne'
}

export type MapLibraryState = {
  hidden: string[]
  custom: CustomMapAsset[]
}

export async function fetchMapLibrary(): Promise<MapLibraryState> {
  const res = await fetch('/api/pas-snow/map-assets', { headers: authHeaders() })
  if (!res.ok) throw new Error('nie udało się pobrać biblioteki map')
  return (await res.json()) as MapLibraryState
}

export async function uploadMapTile(input: {
  name: string
  layer: MapAssetLayer
  pngBase64: string
}): Promise<MapLibraryState> {
  const res = await fetch('/api/pas-snow/map-assets', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
  })
  const data = (await res.json()) as MapLibraryState & { error?: string }
  if (!res.ok) throw new Error(data.error || 'nie udało się dodać kafelka')
  return data
}

export async function hideMapTile(id: string): Promise<MapLibraryState> {
  const res = await fetch('/api/pas-snow/map-assets/hide', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ id }),
  })
  const data = (await res.json()) as MapLibraryState & { error?: string }
  if (!res.ok) throw new Error(data.error || 'nie udało się ukryć kafelka')
  return data
}

export async function restoreMapTiles(): Promise<MapLibraryState> {
  const res = await fetch('/api/pas-snow/map-assets/restore', {
    method: 'POST',
    headers: authHeaders(),
  })
  const data = (await res.json()) as MapLibraryState & { error?: string }
  if (!res.ok) throw new Error(data.error || 'nie udało się przywrócić zestawu')
  return data
}

export async function deleteMapTile(id: string): Promise<MapLibraryState> {
  const res = await fetch(
    '/api/pas-snow/map-assets/' + encodeURIComponent(id),
    { method: 'DELETE', headers: authHeaders() },
  )
  const data = (await res.json()) as MapLibraryState & { error?: string }
  if (!res.ok) throw new Error(data.error || 'nie udało się usunąć kafelka')
  return data
}

export function customTileSrc(id: string): string {
  return '/api/pas-snow/map-assets/file/' + encodeURIComponent(id) + '.png'
}
