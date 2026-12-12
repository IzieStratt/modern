/**
 * Place names for photo GPS, looked up with OpenStreetMap's Nominatim (the app uses
 * Android's geocoder). Only the coordinates are sent.
 */

type Address = Record<string, string | undefined>

/** Builds the name the way the app does from an address: "Sublocality, Locality Region". */
export function formatPlace(sub?: string, locality?: string, region?: string): string | null {
  const parts = [sub, locality].filter((p, i, all): p is string => !!p && all.indexOf(p) === i)
  const joined = parts.join(', ')
  if (region) {
    if (parts.length === 1) return `${joined}, ${region}`
    if (parts.length === 2) return `${joined} ${region}`
    return region
  }
  return joined || null
}

/**
 * Maps an OpenStreetMap address onto Android's parts. Android's locality is the suburb where
 * there is one ("Cook, Australian Capital Territory"), and its sublocality is a neighbourhood
 * inside it ("Prospect Heights, Brooklyn New York").
 */
export function placeFromAddress(a: Address): string | null {
  return formatPlace(
    a.neighbourhood ?? a.quarter,
    a.suburb ?? a.borough ?? a.city_district ?? a.city ?? a.town ?? a.village ?? a.municipality ?? a.hamlet,
    a.state ?? a.territory ?? a.province ?? a.region,
  )
}

const cache = new Map<string, Promise<string | null>>()
// Nominatim allows one request a second.
let queue: Promise<unknown> = Promise.resolve()
const pause = () => new Promise((r) => setTimeout(r, 1100))

async function lookup(lat: number, lon: number): Promise<string | null> {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.search = new URLSearchParams({
    format: 'jsonv2',
    lat: lat.toFixed(5),
    lon: lon.toFixed(5),
    zoom: '14',
    addressdetails: '1',
    'accept-language': navigator.language,
  }).toString()
  const res = await fetch(url, { referrerPolicy: 'strict-origin-when-cross-origin', signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`Nominatim ${res.status}`)
  const body = (await res.json()) as { address?: Address }
  return body.address ? placeFromAddress(body.address) : null
}

/** The place name for a spot, or null when there isn't one (or the lookup failed). */
export function placeName(lat: number, lon: number): Promise<string | null> {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`
  let hit = cache.get(key)
  if (!hit) {
    hit = queue.then(() => lookup(lat, lon))
    queue = hit.then(pause, pause)
    hit = hit.catch(() => {
      cache.delete(key)
      return null
    })
    cache.set(key, hit)
  }
  return hit
}
