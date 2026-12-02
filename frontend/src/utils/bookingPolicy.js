// Dipakai sebagai cadangan sampai kebijakan dari server (/api/v1/booking-policy) berhasil dimuat.
export const DEFAULT_BOOKING_POLICY = {
  timezone: 'Asia/Makassar',
  openTime: '07:00',
  closeTime: '21:00',
  minDurationMinutes: 30,
  maxDurationMinutes: 480,
  allowOvernight: false,
}

// Mengubah respons API (snake_case) ke bentuk yang dipakai di frontend.
export function normalizeBookingPolicy(data) {
  if (!data) return DEFAULT_BOOKING_POLICY
  return {
    timezone: data.timezone || DEFAULT_BOOKING_POLICY.timezone,
    openTime: data.open_time || DEFAULT_BOOKING_POLICY.openTime,
    closeTime: data.close_time || DEFAULT_BOOKING_POLICY.closeTime,
    minDurationMinutes: Number(data.min_duration_minutes) || DEFAULT_BOOKING_POLICY.minDurationMinutes,
    maxDurationMinutes: Number(data.max_duration_minutes) || DEFAULT_BOOKING_POLICY.maxDurationMinutes,
    allowOvernight: Boolean(data.allow_overnight),
  }
}
