// U-Haul base daily rental by truck size (approximate; adjust as needed)
export const TRUCK_SIZES = [
  { id: '10', label: '10 feet', baseRental: 29.95, fuelLperKm: 0.26 },
  { id: '15', label: '15 feet', baseRental: 29.95, fuelLperKm: 0.28 },
  { id: '20', label: '20 feet', baseRental: 39.95, fuelLperKm: 0.30 },
  { id: '26', label: '26 feet', baseRental: 49.95, fuelLperKm: 0.32 },
]

// Per-km fee: range 1.09 – 1.29 $/km; use median, hidden from user
const PER_KM_MIN = 1.09
const PER_KM_MAX = 1.29
export const PER_KM_RATE = (PER_KM_MIN + PER_KM_MAX) / 2 // 1.19

export const LABOR_RATE_PER_HOUR = 50
