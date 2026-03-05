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
  // GeoJSON: geometry.coordinates is array of LineStrings (one per leg); each LineString = array of [lon, lat]
  let coordinates = null
  if (feature?.geometry?.coordinates?.length) {
    const lines = feature.geometry.coordinates
    coordinates = lines.flat(1)
    // Light downsample only for very long routes (we draw client-side; need enough points so route follows roads)
    const maxPoints = 1200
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
  const view = getRouteMapView(waypoints)
  if (!view) return null
  const { minLon, minLat, maxLon, maxLat } = view
  const params = new URLSearchParams({
    style: 'toner-grey',
    width: '360',
    height: '420',
    area: `rect:${minLon},${maxLat},${maxLon},${minLat}`,
    apiKey: key,
  })
  return `https://maps.geoapify.com/v1/staticmap?${params.toString()}`
}

/** Return { centerLon, centerLat, zoom, minLon, maxLon, minLat, maxLat } for waypoints (with padding). */
export function getRouteMapView(waypoints) {
  if (!waypoints?.length) return null
  const lons = waypoints.map((w) => Number(w[1]))
  const lats = waypoints.map((w) => Number(w[0]))
  let minLon = Math.min(...lons)
  let maxLon = Math.max(...lons)
  let minLat = Math.min(...lats)
  let maxLat = Math.max(...lats)
  const spanLon = maxLon - minLon || 0.02
  const spanLat = maxLat - minLat || 0.02
  const pad = 0.15
  minLon -= spanLon * pad
  maxLon += spanLon * pad
  minLat -= spanLat * pad
  maxLat += spanLat * pad
  const centerLon = (minLon + maxLon) / 2
  const centerLat = (minLat + maxLat) / 2
  const span = Math.max(spanLon, spanLat)
  const zoom = Math.max(2, Math.min(16, Math.round(14 - Math.log2(span * 100))))
  return { centerLon, centerLat, zoom, minLon, maxLon, minLat, maxLat }
}

/** Convert lon/lat to pixel x,y when the map is drawn with area=rect (bbox).
 * Geoapify static map uses Web Mercator (EPSG:3857); overlay must match. */
export function projectToMapPixels(lon, lat, view, width, height) {
  if (!view || view.minLon == null) return null
  const { minLon, maxLon, minLat, maxLat } = view
  const spanLon = maxLon - minLon
  const x = spanLon ? ((lon - minLon) / spanLon) * width : width / 2
  // Web Mercator y: same formula as map tiles (north = top, y=0)
  const toMercatorY = (latDeg) => {
    const phi = (latDeg * Math.PI) / 180
    return 0.5 - Math.log((1 + Math.sin(phi)) / (1 - Math.sin(phi))) / (4 * Math.PI)
  }
  const yTop = toMercatorY(maxLat)
  const yBottom = toMercatorY(minLat)
  const spanY = yBottom - yTop
  const y = spanY ? ((toMercatorY(lat) - yTop) / spanY) * height : height / 2
  return { x, y }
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
