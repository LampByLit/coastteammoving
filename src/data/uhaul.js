// U-Haul base daily rental by truck size (approximate; adjust as needed)
export const TRUCK_SIZES = [
  { id: '10', label: '10 ft', baseRental: 29.95 },
  { id: '15', label: '15 ft', baseRental: 29.95 },
  { id: '20', label: '20 ft', baseRental: 39.95 },
  { id: '26', label: '26 ft', baseRental: 49.95 },
]

// Per-mile fee: range 1.09 – 1.29; use median, hidden from user
const PER_MILE_MIN = 1.09
const PER_MILE_MAX = 1.29
export const PER_MILE_RATE = (PER_MILE_MIN + PER_MILE_MAX) / 2 // 1.19

export const KM_PER_MILE = 1.60934
