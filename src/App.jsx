import { useState } from 'react'
import { TRUCK_SIZES, PER_MILE_RATE, KM_PER_MILE } from './data/uhaul'
import './App.css'

function App() {
  const [destinations, setDestinations] = useState([{ id: 1, address: '' }, { id: 2, address: '' }])
  const [truckSize, setTruckSize] = useState(TRUCK_SIZES[0].id)

  const truck = TRUCK_SIZES.find((t) => t.id === truckSize) || TRUCK_SIZES[0]
  const filledStops = destinations.filter((d) => d.address.trim()).length
  // Stub: use placeholder distance when 2+ stops have addresses; replace with Geoapify later
  const distanceKm = filledStops >= 2 ? 100 : 0
  const distanceMiles = distanceKm / KM_PER_MILE
  const rental = truck.baseRental
  const distanceFee = distanceMiles * PER_MILE_RATE
  const total = rental + distanceFee

  const updateAddress = (id, address) => {
    setDestinations((prev) =>
      prev.map((d) => (d.id === id ? { ...d, address } : d))
    )
  }

  const addStop = () => {
    setDestinations((prev) => [
      ...prev,
      { id: Math.max(0, ...prev.map((d) => d.id)) + 1, address: '' },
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
        <section className="card">
          <h2 className="cardTitle">Stops</h2>
          <p className="cardHint">Add origin, waypoints, and destination. Distance used for per-mile fee.</p>
          <ul className="stopList">
            {destinations.map((d, i) => (
              <li key={d.id} className="stopRow">
                <span className="stopLabel">{i === 0 ? 'Origin' : i === destinations.length - 1 ? 'Destination' : `Stop ${i + 1}`}</span>
                <input
                  type="text"
                  className="input"
                  placeholder="Address"
                  value={d.address}
                  onChange={(e) => updateAddress(d.id, e.target.value)}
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

        <section className="card">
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

        <section className="card quoteCard">
          <h2 className="cardTitle">Quote</h2>
          <div className="quoteMeta">
            {filledStops >= 2 ? (
              <span className="quoteDistance">Distance: {distanceKm} km</span>
            ) : (
              <span className="quoteDistanceMuted">Add at least 2 stops for distance</span>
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
      </main>
    </div>
  )
}

export default App
