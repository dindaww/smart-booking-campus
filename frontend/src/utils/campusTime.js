export const CAMPUS_TIME_ZONE = 'Asia/Makassar'

const DAY_MS = 24 * 60 * 60 * 1000

function getParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]))
}

// Tanggal (YYYY-MM-DD) menurut zona waktu kampus, bukan zona waktu browser.
export function getCampusDateKey(date = new Date(), timeZone = CAMPUS_TIME_ZONE) {
  const values = getParts(date, timeZone)
  return `${values.year}-${values.month}-${values.day}`
}

// Menambah/mengurangi hari pada kunci tanggal. Hitungannya murni kalender, jadi aman dari DST.
export function addDaysToDateKey(dateKey, amount) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10)
}

// 0 = Senin ... 6 = Minggu
export function getWeekdayIndex(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7
}

// Tanggal + jam dinding di zona waktu kampus -> ISO UTC. Contoh: ('2026-12-08', '09:30', 'Asia/Makassar').
export function zonedDateTimeToIso(dateKey, time, timeZone = CAMPUS_TIME_ZONE) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute)

  // Selisih zona waktu pada saat tersebut; dihitung dua kali supaya benar di tepi perubahan DST.
  let result = wallClockAsUtc
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const shown = getParts(new Date(result), timeZone)
    const shownAsUtc = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour, shown.minute)
    result -= shownAsUtc - wallClockAsUtc
  }
  return new Date(result).toISOString()
}

export function timeToMinutes(time) {
  const [hour, minute] = String(time).split(':').map(Number)
  return hour * 60 + (minute || 0)
}

export function minutesToTime(minutes) {
  const hour = Math.floor(minutes / 60)
  const minute = Math.round(minutes % 60)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

// Menit sejak 00:00 pada tanggal kampus tertentu (bisa <0 atau >1440 jika berada di hari lain).
export function minutesFromDayStart(isoValue, dateKey, timeZone = CAMPUS_TIME_ZONE) {
  const dayStart = Date.parse(zonedDateTimeToIso(dateKey, '00:00', timeZone))
  return (Date.parse(isoValue) - dayStart) / 60000
}

export function formatCampusTime(value, timeZone = CAMPUS_TIME_ZONE) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(value))
}

export function formatDuration(minutes) {
  const rounded = Math.max(0, Math.round(minutes))
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (hours && rest) return `${hours}h ${rest}m`
  return hours ? `${hours}h` : `${rest}m`
}

export const DAY_IN_MS = DAY_MS
