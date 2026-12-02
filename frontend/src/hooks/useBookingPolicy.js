import { useEffect, useState } from 'react'
import { getBookingPolicy } from '../services/roomService'
import { DEFAULT_BOOKING_POLICY, normalizeBookingPolicy } from '../utils/bookingPolicy'

let cachedPolicy = null
let policyRequest = null

function loadPolicy() {
  if (!policyRequest) {
    policyRequest = getBookingPolicy()
      .then((response) => { cachedPolicy = normalizeBookingPolicy(response.data); return cachedPolicy })
      .finally(() => { policyRequest = null })
  }
  return policyRequest
}

// Jam operasional, zona waktu, dan batas durasi diambil dari server. Jika gagal, memakai nilai bawaan.
export default function useBookingPolicy() {
  const [policy, setPolicy] = useState(() => cachedPolicy || DEFAULT_BOOKING_POLICY)
  const [error, setError] = useState('')

  useEffect(() => {
    if (cachedPolicy) return undefined
    let active = true
    loadPolicy()
      .then((loaded) => { if (active) setPolicy(loaded) })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Booking policy could not be loaded. Showing defaults; the server will validate every booking.')
        }
      })
    return () => { active = false }
  }, [])

  return { ...policy, error }
}
