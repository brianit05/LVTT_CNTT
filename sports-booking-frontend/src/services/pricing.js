import { useCurrency } from '../composables/useCurrency'

const { formatVND: formatCurrencyVND } = useCurrency()

// Đồng bộ logic với Court.methods.getPriceForTime ở backend (chỉ dùng để ƯỚC TÍNH
// hiển thị trên UI — giá thật luôn được backend tính lại khi tạo booking).
export function getPriceForTime(court, date) {
  if (!court) return 0
  const day = date.getDay()
  const dayType = day === 0 || day === 6 ? 'weekend' : 'weekday'
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const hhmm = `${hh}:${mm}`

  const matched = (court.pricingRules || []).find(
    (rule) => rule.dayType === dayType && hhmm >= rule.startTime && hhmm < rule.endTime
  )
  return matched ? matched.pricePerHour : (court.defaultPricePerHour || 0)
}

export function calculateCourtPrice(court, startHour, endHour, dateStr) {
  if (!court || startHour === null || endHour === null || endHour <= startHour) return 0
  let total = 0
  for (let h = startHour; h < endHour; h += 1) {
    const slotDate = new Date(`${dateStr}T${String(h).padStart(2, '0')}:00:00`)
    total += getPriceForTime(court, slotDate)
  }
  return total
}

export function formatVND(amount) {
  return formatCurrencyVND(amount || 0)
}

