const API_KEY = import.meta.env.VITE_GEOAPIFY_API_KEY
const BASE = 'https://api.geoapify.com/v1'

function getKey() {
  return API_KEY || null
}

/**
 * Address autocomplete. Returns suggestions with formatted address and lat/lon.
 */
export async function getAutocompleteSuggestions(text) {
  if (!text || text.trim().length < 3) return []
  const key = getKey()
  if (!key) return []
  const url = `${BASE}/geocode/autocomplete?text=${encodeURIComponent(text.trim())}&format=json&limit=5&apiKey=${key}`
  const res = await fetch(url)
  if (!res.ok) return []
  const data = await res.json()
  const features = data.features || data.results || []
  return features.map((f) => {
    const p = f.properties || f
    return {
      formatted: p.formatted || p.address_line1 || p.name || '',
      lat: p.lat,
      lon: p.lon,
    }
  }).filter((s) => s.formatted && s.lat != null && s.lon != null)
}

/**
 * Forward geocode a single address string to lat/lon.
 */
export async function geocodeAddress(address) {
  if (!address || !address.trim()) return null
  const key = getKey()
  if (!key) return null
  const url = `${BASE}/geocode/search?text=${encodeURIComponent(address.trim())}&format=json&limit=1&apiKey=${key}`
  const res = await fetch(url)
  if (!res.ok) return null
  const data = await res.json()
  const f = data.features?.[0]
  if (!f) return null
  const p = f.properties || f
  return { lat: p.lat, lon: p.lon }
}

/**
 * Get route distance in km. waypoints = array of [lat, lon].
 */
export async function getRouteDistanceKm(waypoints) {
  if (!waypoints || waypoints.length < 2) return null
  const key = getKey()
  if (!key) return null
  const waypointsStr = waypoints.map((w) => `${Number(w[0])},${Number(w[1])}`).join('|')
  const url = `${BASE}/routing?waypoints=${waypointsStr}&mode=drive&format=json&units=metric&apiKey=${key}`
  const res = await fetch(url)
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || 'Routing failed')
  }
  const data = await res.json()
  const route = data.features?.[0]?.properties ?? data.results?.[0] ?? data
  if (!route) return null
  let distanceMeters = route.distance
  if (typeof distanceMeters === 'number' && distanceMeters > 0) return distanceMeters / 1000
  const legs = route.legs || []
  if (legs.length) {
    distanceMeters = legs.reduce((sum, leg) => sum + (leg.distance || 0), 0)
    if (distanceMeters > 0) return distanceMeters / 1000
  }
  return null
}

/**
 * Reverse geocode lat/lon to a short place label (city, region, postcode) for fuel/search.
 * Prefer "City, Region" or postcode so Apify FuelPrices gets a clear location (works for US & Canada).
 */
export async function reverseGeocodeToPlace(lat, lon) {
  if (lat == null || lon == null) return null
  const key = getKey()
  if (!key) return null
  const url = `${BASE}/geocode/reverse?lat=${Number(lat)}&lon=${Number(lon)}&format=json&limit=1&apiKey=${key}`
  const res = await fetch(url)
  if (!res.ok) return null
  const data = await res.json()
  const f = data.features?.[0]
  if (!f) return null
  const p = f.properties || f
  const city = p.city || p.town || p.village || p.municipality
  const region = p.state || p.region || p.state_code
  const postcode = p.postcode
  if (city && region) return `${city}, ${region}`
  if (postcode && region) return `${postcode}, ${region}`
  if (city) return city
  if (postcode) return postcode
  return p.formatted || p.address_line1 || null
}
