/**
 * Apify FuelPrices actor (johnvc/fuelprices).
 * Runs sync and returns dataset items. Token from VITE_APIFY_TOKEN.
 * For production, use a backend proxy so the token is not exposed.
 */
const TOKEN = import.meta.env.VITE_APIFY_TOKEN
const ACTOR = 'johnvc~fuelprices'
const SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items`

/**
 * Fetch live fuel prices for a location (ZIP, city, or place name).
 * @param {string} search - Location: ZIP, city, or place (e.g. "11507", "New York, NY")
 * @param {1|2|3} [fuel=1] - 1=Regular, 2=Midgrade, 3=Premium
 * @returns {Promise<Array>} Dataset items: name, address_*, price_cash, price_credit, etc.
 */
export async function getFuelPrices(search, fuel = 1) {
  if (!search || String(search).trim() === '') return []
  const token = TOKEN || null
  if (!token) throw new Error('Apify API token not set. Add VITE_APIFY_TOKEN to .env')
  const url = `${SYNC_URL}?token=${encodeURIComponent(token)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      search: String(search).trim(),
      fuel: Number(fuel) || 1,
      lang: 'en',
      maxAge: 0,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error?.message || res.statusText || 'Fuel prices request failed')
  }
  const data = await res.json()
  return Array.isArray(data) ? data : []
}
