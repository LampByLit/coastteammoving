import { useState, useEffect } from 'react'
import { TRUCK_SIZES, PER_KM_RATE, LABOR_RATE_PER_HOUR } from './data/uhaul'
import { getRouteDistanceKm, getRouteMapUrl, reverseGeocodeToPlace } from './api/geoapify'
import { getFuelPrices } from './api/apifyFuel'
import AddressInput from './components/AddressInput'
import './App.css'

function App() {
  const [destinations, setDestinations] = useState([
    { id: 1, address: '', lat: null, lon: null },
    { id: 2, address: '', lat: null, lon: null },
  ])
  const [truckSize, setTruckSize] = useState(TRUCK_SIZES[0].id)
  const [routeDistanceKm, setRouteDistanceKm] = useState(null)
  const [routeCoordinates, setRouteCoordinates] = useState(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState(null)
  const [fuelEnabled, setFuelEnabled] = useState(false)
  const [fuelLoading, setFuelLoading] = useState(false)
  const [fuelError, setFuelError] = useState(null)
  const [fuelStations, setFuelStations] = useState([])
  const [fuelSearchLabel, setFuelSearchLabel] = useState('')
  const [fuelSearchLoading, setFuelSearchLoading] = useState(false)
  const [laborEnabled, setLaborEnabled] = useState(false)
  const [movers, setMovers] = useState([{ id: 1, hours: 2 }, { id: 2, hours: 2 }])

  const waypoints = destinations
    .filter((d) => d.lat != null && d.lon != null)
    .map((d) => [d.lat, d.lon])

  const waypointsKey = waypoints.length >= 2 ? waypoints.map((w) => `${w[0]},${w[1]}`).join('|') : ''

  useEffect(() => {
    if (!waypointsKey) {
      setRouteDistanceKm(null)
      setRouteCoordinates(null)
      setRouteError(null)
      return
    }
    let cancelled = false
    setRouteLoading(true)
    setRouteError(null)
    getRouteDistanceKm(waypoints)
      .then((result) => {
        if (!cancelled && result != null) {
          setRouteDistanceKm(result.distanceKm)
          setRouteCoordinates(result.coordinates ?? null)
          setRouteError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRouteDistanceKm(null)
          setRouteCoordinates(null)
          setRouteError(err.message || 'Could not get route')
        }
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false)
      })
    return () => { cancelled = true }
  }, [waypointsKey])

  const destination = destinations[destinations.length - 1]
  const hasDestinationAddress = !!destination?.address?.trim()

  useEffect(() => {
    if (!fuelEnabled) return
    const dest = destinations[destinations.length - 1]
    if (!dest) return
    if (dest.lat != null && dest.lon != null) {
      setFuelSearchLoading(true)
      reverseGeocodeToPlace(dest.lat, dest.lon)
        .then((place) => {
          setFuelSearchLabel(place || dest.address || '')
        })
        .catch(() => setFuelSearchLabel(dest.address || ''))
        .finally(() => setFuelSearchLoading(false))
    } else {
      setFuelSearchLabel(dest.address || '')
    }
  }, [fuelEnabled, destinations])

  // Auto-fetch fuel prices when fuel is enabled and we have a destination search label (regular gas only for quote)
  useEffect(() => {
    if (!fuelEnabled || !fuelSearchLabel.trim()) return
    let cancelled = false
    setFuelLoading(true)
    setFuelError(null)
    getFuelPrices(fuelSearchLabel.trim(), 1)
      .then((items) => {
        if (!cancelled) {
          setFuelStations(items)
          setFuelError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFuelStations([])
          setFuelError(err.message || 'Could not get fuel prices')
        }
      })
      .finally(() => {
        if (!cancelled) setFuelLoading(false)
      })
    return () => { cancelled = true }
  }, [fuelEnabled, fuelSearchLabel])

  const truck = TRUCK_SIZES.find((t) => t.id === truckSize) || TRUCK_SIZES[0]
  const distanceKm = routeDistanceKm != null ? routeDistanceKm : 0
  const rental = truck.baseRental
  const distanceFee = distanceKm * PER_KM_RATE

  // First station price in $/L (for quote). Canada = cents/L from API; US = $/gal, convert to $/L.
  const isCanadaFuel = fuelSearchLabel.includes('Canada') || fuelSearchLabel.includes(', BC') || /,\s*(BC|AB|ON|QC|MB|SK|NS|NB|NL|PE|NT|YT|NU)\b/.test(fuelSearchLabel) || (fuelStations[0]?.address_region && ['BC','AB','ON','QC','MB','SK','NS','NB','NL','PE','NT','YT','NU'].includes(String(fuelStations[0].address_region).toUpperCase()))
  const firstPriceRaw = fuelStations[0] && (fuelStations[0].price_credit != null ? fuelStations[0].price_credit : fuelStations[0].price_cash)
  const pricePerLitre = (() => {
    if (firstPriceRaw == null || firstPriceRaw === '') return null
    const num = Number(firstPriceRaw)
    if (Number.isNaN(num)) return null
    if (isCanadaFuel) return num > 50 ? num / 100 : num
    if (num > 20) return num / 100
    return num / 3.78541
  })()
  const fuelLperKm = truck.fuelLperKm ?? 0.28
  const fuelCost = (fuelEnabled && distanceKm > 0 && pricePerLitre != null && pricePerLitre > 0)
    ? distanceKm * fuelLperKm * pricePerLitre
    : 0
  const laborCost = laborEnabled
    ? movers.reduce((sum, m) => sum + (Number(m.hours) || 0) * LABOR_RATE_PER_HOUR, 0)
    : 0
  const total = rental + distanceFee + fuelCost + laborCost

  const updateAddress = (id, address, lat, lon) => {
    setDestinations((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, address, lat: lat ?? null, lon: lon ?? null }
          : d
      )
    )
  }

  const addStop = () => {
    setDestinations((prev) => [
      ...prev,
      {
        id: Math.max(0, ...prev.map((d) => d.id)) + 1,
        address: '',
        lat: null,
        lon: null,
      },
    ])
  }

  const removeStop = (id) => {
    if (destinations.length <= 2) return
    setDestinations((prev) => prev.filter((d) => d.id !== id))
  }

  const addMover = () => {
    setMovers((prev) => [
      ...prev,
      { id: Math.max(0, ...prev.map((m) => m.id)) + 1, hours: 2 },
    ])
  }

  const removeMover = (id) => {
    if (movers.length <= 1) return
    setMovers((prev) => prev.filter((m) => m.id !== id))
  }

  const updateMoverHours = (id, hours) => {
    const n = Number(hours)
    setMovers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, hours: isNaN(n) || n < 0 ? 0 : n } : m))
    )
  }

  return (
    <div className="app">
      <header className="appBar">
        <h1 className="appTitle">Coast Team Moving</h1>
      </header>

      <main className="main">
        <div className="mainGrid">
          <section className="card mainLeft">
            <h2 className="cardTitle">Stops</h2>
            <p className="cardHint">
              Add stops.
            </p>
            <ul className="stopList">
            {destinations.map((d, i) => (
              <li key={d.id} className="stopRow">
                <span className="stopLabel">
                  {i === 0 ? 'Origin' : i === destinations.length - 1 ? 'Destination' : `Stop ${i + 1}`}
                </span>
                <AddressInput
                  value={d.address}
                  onChange={(address, lat, lon) => updateAddress(d.id, address, lat, lon)}
                  placeholder="Start typing address..."
                />
                <button
                  type="button"
                  className="btnIcon"
                  onClick={() => removeStop(d.id)}
                  disabled={destinations.length <= 2}
                  aria-label="Remove stop"
                >
                  −
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btnSecondary" onClick={addStop}>
            + Add stop
          </button>
        </section>

        <section className="card quoteCard mainCenter">
          <h2 className="cardTitle">Quote</h2>
          <div className="quoteMeta">
            {routeLoading && waypoints.length >= 2 && (
              <span className="quoteDistanceMuted">Getting route...</span>
            )}
            {routeError && waypoints.length >= 2 && (
              <span className="quoteDistanceError">{routeError}</span>
            )}
            {!routeLoading && routeDistanceKm != null && (
              <>
                <span className="quoteDistance">
                  Distance: {Math.round(routeDistanceKm)} km
                </span>
                <span className="quoteDistanceSub">
                  {Math.round(routeDistanceKm)} km × ${PER_KM_RATE.toFixed(2)}/km
                </span>
              </>
            )}
            {!routeLoading && !routeError && waypoints.length < 2 && (
              <span className="quoteDistanceMuted">
                Select addresses at 2+ stops for route distance
              </span>
            )}
          </div>
          <dl className="quoteBreakdown">
            <div className="quoteRow">
              <dt>Rental</dt>
              <dd>${rental.toFixed(2)}</dd>
            </div>
            <div className="quoteRow">
              <dt>Distance fee</dt>
              <dd>${distanceFee.toFixed(2)}</dd>
            </div>
            {fuelEnabled && (
              <div className="quoteRow">
                <dt>Fuel</dt>
                <dd>
                  {fuelLoading ? '…' : fuelCost > 0 ? `$${fuelCost.toFixed(2)}` : '—'}
                </dd>
              </div>
            )}
            {laborEnabled && (
              <div className="quoteRow">
                <dt>Labor</dt>
                <dd>${laborCost.toFixed(2)}</dd>
              </div>
            )}
            <div className="quoteRow quoteTotal">
              <dt>Total</dt>
              <dd>${total.toFixed(2)}</dd>
            </div>
          </dl>
          {waypoints.length >= 2 && (() => {
            const mapUrl = getRouteMapUrl(waypoints, routeCoordinates)
            if (!mapUrl) return null
            return (
              <div className="quoteMapWrap">
                <img
                  src={mapUrl}
                  alt="Route map"
                  className="quoteMap"
                  width={360}
                  height={200}
                />
              </div>
            )
          })()}
        </section>

        <section className="card mainRight">
          <h2 className="cardTitle">Truck size</h2>
          <div className="truckGrid">
            {TRUCK_SIZES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`truckCard ${truckSize === t.id ? 'truckCardActive' : ''}`}
                onClick={() => setTruckSize(t.id)}
              >
                <span className="truckLabel">{t.label}</span>
                <span className="truckPrice">${t.baseRental.toFixed(2)}</span>
              </button>
            ))}
          </div>

          <div className="optionalSection">
            <label className="toggleRow">
              <input
                type="checkbox"
                checked={fuelEnabled}
                onChange={(e) => setFuelEnabled(e.target.checked)}
              />
              <span className="toggleLabel">Fuel</span>
            </label>
            {fuelEnabled && (
              <div className="fuelPanel">
                <p className="optionalHint">
                  Regular fuel from nearest station; price is applied to trip distance and added to total.
                </p>
                {fuelSearchLoading && (
                  <p className="optionalHint">Resolving destination…</p>
                )}
                {!fuelSearchLoading && fuelSearchLabel && (
                  <p className="fuelSearchLabel">Nearest to: <strong>{fuelSearchLabel}</strong></p>
                )}
                {!hasDestinationAddress && !fuelSearchLoading && (
                  <p className="optionalHint">Set destination address above to estimate fuel.</p>
                )}
                {fuelError && <p className="quoteDistanceError">{fuelError}</p>}
                {fuelStations.length > 0 && (() => {
                  const isCanada = fuelSearchLabel.includes('Canada') || fuelSearchLabel.includes(', BC') || /,\s*(BC|AB|ON|QC|MB|SK|NS|NB|NL|PE|NT|YT|NU)\b/.test(fuelSearchLabel) || (fuelStations[0]?.address_region && ['BC','AB','ON','QC','MB','SK','NS','NB','NL','PE','NT','YT','NU'].includes(String(fuelStations[0].address_region).toUpperCase()))
                  const formatPrice = (p) => {
                    if (p == null || p === '') return null
                    const num = Number(p)
                    if (Number.isNaN(num)) return null
                    if (isCanada) {
                      if (num > 50) return { text: `${(num / 100).toFixed(2)} $/L`, raw: num / 100 }
                      return { text: `${num.toFixed(2)} $/L`, raw: num }
                    }
                    if (num > 20) return { text: `${(num / 100).toFixed(2)} $/L`, raw: num / 100 }
                    return { text: `${(num / 3.78541).toFixed(2)} $/L`, raw: num / 3.78541 }
                  }
                  const s = fuelStations[0]
                  const price = s.price_credit != null ? s.price_credit : s.price_cash
                  const formatted = formatPrice(price)
                  return (
                  <ul className="fuelList">
                    <li className="fuelItem">
                      <span className="fuelStationName">{s.name}</span>
                      <span className="fuelStationPrice">
                        {formatted ? formatted.text : '—'}
                      </span>
                      {(s.address_line1 || s.address_locality) && (
                        <span className="fuelStationAddr">
                          {[s.address_line1, s.address_locality, s.address_region].filter(Boolean).join(', ')}
                        </span>
                      )}
                    </li>
                  </ul>
                  )
                })()}
                {!fuelLoading && !fuelError && fuelStations.length === 0 && fuelSearchLabel.trim() && (
                  <p className="optionalHint">No stations found for this location.</p>
                )}
              </div>
            )}
          </div>

          <div className="optionalSection">
            <label className="toggleRow">
              <input
                type="checkbox"
                checked={laborEnabled}
                onChange={(e) => setLaborEnabled(e.target.checked)}
              />
              <span className="toggleLabel">Labor</span>
            </label>
            {laborEnabled && (
              <div className="laborPanel">
                <p className="optionalHint">$50/hour per mover. Add movers and set hours.</p>
                <ul className="moverList">
                  {movers.map((m, i) => (
                    <li key={m.id} className="moverRow">
                      <span className="moverLabel">Mover {i + 1}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="input moverHours"
                        value={m.hours}
                        onChange={(e) => updateMoverHours(m.id, e.target.value)}
                        aria-label={`Mover ${i + 1} hours`}
                      />
                      <span className="moverHoursLabel">hrs</span>
                      <button
                        type="button"
                        className="btnIcon"
                        onClick={() => removeMover(m.id)}
                        disabled={movers.length <= 1}
                        aria-label="Remove mover"
                      >
                        −
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" className="btnSecondary" onClick={addMover}>
                  + Add mover
                </button>
              </div>
            )}
          </div>
        </section>
        </div>
      </main>
    </div>
  )
}

export default App
