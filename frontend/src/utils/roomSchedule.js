import { minutesFromDayStart, timeToMinutes } from './campusTime'

// Menggabungkan interval yang saling tumpang tindih supaya total waktu terpakai tidak terhitung dobel.
function mergeIntervals(intervals) {
  const sorted = [...intervals].sort((a, b) => a.start - b.start)
  const merged = []
  sorted.forEach((interval) => {
    const last = merged[merged.length - 1]
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end)
    else merged.push({ ...interval })
  })
  return merged
}

/**
 * Mengubah daftar booking mentah dari API menjadi jadwal satu ruangan pada satu hari.
 * Semua perhitungan memakai zona waktu kampus, bukan zona waktu browser.
 */
export function buildRoomDay({ bookings = [], dateKey, timeZone, openTime, closeTime }) {
  const open = timeToMinutes(openTime)
  const close = timeToMinutes(closeTime)

  const busy = bookings
    .map((booking) => ({
      status: booking.status,
      startAt: booking.start_at,
      endAt: booking.end_at,
      start: minutesFromDayStart(booking.start_at, dateKey, timeZone),
      end: minutesFromDayStart(booking.end_at, dateKey, timeZone),
    }))
    // Hanya booking yang menyentuh jam operasional pada hari ini.
    .filter((item) => item.end > open && item.start < close)
    .sort((a, b) => a.start - b.start)
    .map((item) => ({ ...item, clippedStart: Math.max(item.start, open), clippedEnd: Math.min(item.end, close) }))

  const merged = mergeIntervals(busy.map((item) => ({ start: item.clippedStart, end: item.clippedEnd })))

  const free = []
  let cursor = open
  merged.forEach((interval) => {
    if (interval.start > cursor) free.push({ start: cursor, end: interval.start })
    cursor = Math.max(cursor, interval.end)
  })
  if (cursor < close) free.push({ start: cursor, end: close })

  const freeMinutes = free.reduce((total, slot) => total + (slot.end - slot.start), 0)
  const state = busy.length === 0 ? 'free' : freeMinutes === 0 ? 'full' : 'partial'

  return { open, close, busy, free, freeMinutes, state }
}

// Apakah ruangan kosong penuh pada rentang jam tertentu (dipakai filter ketersediaan di daftar ruangan).
export function isRoomFreeBetween(bookings, startIso, endIso) {
  const start = Date.parse(startIso)
  const end = Date.parse(endIso)
  return !bookings.some((booking) => Date.parse(booking.start_at) < end && Date.parse(booking.end_at) > start)
}
