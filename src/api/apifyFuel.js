/**
 * Apify FuelPrices actor (johnvc/fuelprices). Calls our /api/fuel proxy; token stays server-side.
 */
const API_BASE = '/api'

/**
 * Fetch live fuel prices for a location (ZIP, city, or place name).
 * @param {string} search - Location: ZIP, city, or place (e.g. "11507", "New York, NY")
 * @param {1|2|3} [fuel=1] - 1=Regular, 2=Midgrade, 3=Premium
 * @returns {Promise<Array>} Dataset items: name, address_*, price_cash, price_credit, etc.
 */
export async function getFuelPrices(search, fuel = 1) {
  if (!search || String(search).trim() === '') return []
  const res = await fetch(`${API_BASE}/fuel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      search: String(search).trim(),
      fuel: Number(fuel) || 1,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || res.statusText || 'Fuel prices request failed')
  }
  const data = await res.json()
  return Array.isArray(data) ? data : []
}
