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
 * Get route distance in km and route geometry. waypoints = array of [lat, lon].
 * Returns { distanceKm, coordinates } where coordinates is array of [lon, lat] for the route line (or null).
 */
export async function getRouteDistanceKm(waypoints) {
  if (!waypoints || waypoints.length < 2) return null
  const key = getKey()
  if (!key) return null
  const waypointsStr = waypoints.map((w) => `${Number(w[0])},${Number(w[1])}`).join('|')
  const url = `${BASE}/routing?waypoints=${waypointsStr}&mode=drive&units=metric&apiKey=${key}`
  const res = await fetch(url)
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.message || 'Routing failed')
  }
  const data = await res.json()
  const feature = data.features?.[0]
  const route = feature?.properties ?? data.results?.[0] ?? data
  if (!route) return null
  let distanceMeters = route.distance
  if (typeof distanceMeters !== 'number' || distanceMeters <= 0) {
    const legs = route.legs || []
    distanceMeters = legs.length
      ? legs.reduce((sum, leg) => sum + (leg.distance || 0), 0)
      : 0
  }
  const distanceKm = distanceMeters > 0 ? distanceMeters / 1000 : null
  // GeoJSON geometry: MultiLineString = array of LineStrings; each LineString = array of [lon, lat]
  let coordinates = null
  if (feature?.geometry?.coordinates?.length) {
    const lines = feature.geometry.coordinates
    coordinates = lines.flat()
    // Downsample if huge (static map URL limit): keep every Nth point so we stay under ~1500 chars for polyline
    const maxPoints = 80
    if (coordinates.length > maxPoints) {
      const step = coordinates.length / maxPoints
      coordinates = Array.from({ length: maxPoints }, (_, i) =>
        coordinates[Math.min(Math.floor(i * step), coordinates.length - 1)]
      )
    }
  }
  return { distanceKm, coordinates }
}

/**
 * Build a Geoapify Static Map URL showing waypoints and optional route line.
 * waypoints = array of [lat, lon], routeCoordinates = array of [lon, lat] or null.
 */
export function getRouteMapUrl(waypoints, routeCoordinates) {
  const key = getKey()
  if (!key || !waypoints?.length) return null
  const params = new URLSearchParams({
    style: 'osm-bright',
    width: '360',
    height: '200',
    apiKey: key,
  })
  const markers = waypoints.map((w, i) => {
    const [lat, lon] = w
    const color = i === 0 ? '%23009B77' : i === waypoints.length - 1 ? '%23b00020' : '%23666'
    const text = i === 0 ? 'A' : i === waypoints.length - 1 ? 'B' : String(i)
    return `lonlat:${lon},${lat};type:circle;color:${color};size:32;text:${text};contentcolor:%23fff;contentsize:14;whitecircle:no`
  })
  params.set('marker', markers.join('|'))
  // Route line
  if (routeCoordinates?.length >= 2) {
    const polyline = routeCoordinates.map((c) => `${c[0]},${c[1]}`).join(',')
    params.set(
      'geometry',
      `polyline:${polyline};linewidth:4;linecolor:%23009B77;lineopacity:0.9`
    )
  }
  return `https://maps.geoapify.com/v1/staticmap?${params.toString()}`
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
