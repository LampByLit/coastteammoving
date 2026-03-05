// U-Haul base daily rental by truck size (approximate; adjust as needed)
export const TRUCK_SIZES = [
  { id: '10', label: '10 ft', baseRental: 29.95 },
  { id: '15', label: '15 ft', baseRental: 29.95 },
  { id: '20', label: '20 ft', baseRental: 39.95 },
  { id: '26', label: '26 ft', baseRental: 49.95 },
]

// Per-km fee: converted from U-Haul per-mile range 1.09–1.29; median 1.19/mi → ~0.74/km
export const KM_PER_MILE = 1.60934
const PER_MILE_MIN = 1.09
const PER_MILE_MAX = 1.29
const PER_MILE_MEDIAN = (PER_MILE_MIN + PER_MILE_MAX) / 2
export const PER_KM_RATE = PER_MILE_MEDIAN / KM_PER_MILE
