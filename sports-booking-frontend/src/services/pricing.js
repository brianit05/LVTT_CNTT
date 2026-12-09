import { useCurrency } from '../composables/useCurrency'

const { formatVND: formatCurrencyVND } = useCurrency()

// Đồng bộ chính xác 100% với Court.methods.getPriceForTime ở Backend theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)
export function getPriceForTime(court, date) {
  if (!court || !(date instanceof Date) || Number.isNaN(date.getTime())) return 0

  const vnFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const parts = vnFormatter.formatToParts(date)
  let weekday = 'Mon'
  let hh = '00'
  let mm = '00'
  for (const p of parts) {
    if (p.type === 'weekday') weekday = p.value
    if (p.type === 'hour') hh = String(Number(p.value) % 24).padStart(2, '0')
    if (p.type === 'minute') mm = p.value
  }
  const dayType = weekday === 'Sat' || weekday === 'Sun' ? 'weekend' : 'weekday'
  const hhmm = `${hh}:${mm}`

  const matched = (court.pricingRules || []).find(
    (rule) => rule.dayType === dayType && hhmm >= rule.startTime && hhmm < rule.endTime
  )
  return matched ? Number(matched.pricePerHour || 0) : Number(court.defaultPricePerHour || 0)
}

export function calculateCourtPrice(court, startHour, endHour, dateStr) {
  if (!court || startHour === null || endHour === null || endHour <= startHour) return 0
  let total = 0
  for (let h = startHour; h < endHour; h += 1) {
    const slotDate = new Date(`${dateStr}T${String(h).padStart(2, '0')}:15:00+07:00`)
    total += getPriceForTime(court, slotDate)
  }
  return total
}

export function formatVND(amount) {
  return formatCurrencyVND(amount || 0)
}

export function formatShortVND(amount) {
  const n = Number(amount || 0)
  if (n >= 1000000) {
    const tr = n / 1000000
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)}tr`
  }
  if (n >= 1000) {
    return `${Math.round(n / 1000)}k`
  }
  return `${n}đ`
}
