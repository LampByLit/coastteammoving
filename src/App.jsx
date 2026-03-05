import { useState, useEffect } from 'react'
import { TRUCK_SIZES, PER_KM_RATE } from './data/uhaul'
import { getRouteDistanceKm } from './api/geoapify'
import AddressInput from './components/AddressInput'
import './App.css'

function App() {
  const [destinations, setDestinations] = useState([
    { id: 1, address: '', lat: null, lon: null },
    { id: 2, address: '', lat: null, lon: null },
  ])
  const [truckSize, setTruckSize] = useState(TRUCK_SIZES[0].id)
  const [routeDistanceKm, setRouteDistanceKm] = useState(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState(null)

  const waypoints = destinations
    .filter((d) => d.lat != null && d.lon != null)
    .map((d) => [d.lat, d.lon])

  const waypointsKey = waypoints.length >= 2 ? waypoints.map((w) => `${w[0]},${w[1]}`).join('|') : ''

  useEffect(() => {
    if (!waypointsKey) {
      setRouteDistanceKm(null)
      setRouteError(null)
      return
    }
    let cancelled = false
    setRouteLoading(true)
    setRouteError(null)
    getRouteDistanceKm(waypoints)
      .then((km) => {
        if (!cancelled && km != null) {
          setRouteDistanceKm(km)
          setRouteError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRouteDistanceKm(null)
          setRouteError(err.message || 'Could not get route')
        }
      })
      .finally(() => {
        if (!cancelled) setRouteLoading(false)
      })
    return () => { cancelled = true }
  }, [waypointsKey])

  const truck = TRUCK_SIZES.find((t) => t.id === truckSize) || TRUCK_SIZES[0]
  const distanceKm = routeDistanceKm != null ? routeDistanceKm : 0
  const rental = truck.baseRental
  const distanceFee = distanceKm * PER_KM_RATE
  const total = rental + distanceFee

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

  return (
    <div className="app">
      <header className="appBar">
        <h1 className="appTitle">Quote Generator</h1>
      </header>

      <main className="main">
        <div className="mainGrid">
          <section className="card mainLeft">
            <h2 className="cardTitle">Stops</h2>
            <p className="cardHint">
              Add origin, waypoints, and destination. Choose an address from the list for accurate distance.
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
            <div className="quoteRow quoteTotal">
              <dt>Total</dt>
              <dd>${total.toFixed(2)}</dd>
            </div>
          </dl>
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
                <span className="truckSublabel">base</span>
              </button>
            ))}
          </div>
        </section>
        </div>
      </main>
    </div>
  )
}

export default App
