// U-Haul base daily rental by truck size (approximate; adjust as needed)
export const TRUCK_SIZES = [
  { id: '10', label: '10 ft', baseRental: 29.95 },
  { id: '15', label: '15 ft', baseRental: 29.95 },
  { id: '20', label: '20 ft', baseRental: 39.95 },
  { id: '26', label: '26 ft', baseRental: 49.95 },
]

// Per-km fee: range 1.09 – 1.29 $/km; use median, hidden from user
const PER_KM_MIN = 1.09
const PER_KM_MAX = 1.29
export const PER_KM_RATE = (PER_KM_MIN + PER_KM_MAX) / 2 // 1.19
