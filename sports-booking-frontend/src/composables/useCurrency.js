/**
 * Composable định dạng tiền tệ VNĐ và số học chuẩn Việt Nam.
 */
export function useCurrency() {
  const formatVND = (amount) => {
    if (amount === undefined || amount === null) return '0 ₫'
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(amount)
  }

  const formatNumber = (num) => {
    if (!num) return '0'
    return new Intl.NumberFormat('vi-VN').format(num)
  }

  return {
    formatVND,
    formatNumber,
  }
}
