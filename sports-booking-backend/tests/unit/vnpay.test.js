const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const vnpayService = require('../../src/services/vnpayService');
const vnpayConfig = require('../../src/config/vnpayConfig');

describe('VNPay Service & Security Unit Tests', () => {
  it('sinh URL thanh toán VNPay chuẩn v2.1.0 kèm tham số vnp_Amount nhân 100 và chữ ký HMAC-SHA512', () => {
    const bookingId = '65f123456789012345678901';
    const amount = 150000;
    const { paymentUrl, txnRef } = vnpayService.createPaymentUrl({
      bookingId,
      amount,
      orderInfo: 'Coc tien san PlayNEX',
    });

    assert.ok(paymentUrl.includes(vnpayConfig.vnp_Url));
    assert.ok(paymentUrl.includes('vnp_Amount=15000000'));
    assert.ok(paymentUrl.includes('vnp_TmnCode=' + vnpayConfig.vnp_TmnCode));
    assert.ok(paymentUrl.includes('vnp_SecureHash='));
    assert.ok(txnRef.startsWith(bookingId + '_'));
  });

  it('xác thực thành công chữ ký HMAC-SHA512 hợp lệ từ VNPay Return URL', () => {
    const bookingId = '65f123456789012345678901';
    const rawTxnRef = bookingId + '_1710000000000';
    const mockParams = {
      vnp_Amount: '15000000',
      vnp_BankCode: 'NCB',
      vnp_CardType: 'ATM',
      vnp_OrderInfo: 'Coc tien san PlayNEX',
      vnp_PayDate: '20260923050000',
      vnp_ResponseCode: '00',
      vnp_TmnCode: vnpayConfig.vnp_TmnCode,
      vnp_TransactionNo: '14567890',
      vnp_TransactionStatus: '00',
      vnp_TxnRef: rawTxnRef,
    };

    const sorted = vnpayService.sortObject(mockParams);
    const signData = Object.keys(sorted)
      .map((k) => `${k}=${sorted[k]}`)
      .join('&');
    const hmac = crypto.createHmac('sha512', vnpayConfig.vnp_HashSecret);
    mockParams.vnp_SecureHash = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    const result = vnpayService.verifyReturnUrl(mockParams);
    assert.equal(result.isValid, true);
    assert.equal(result.isSuccess, true);
    assert.equal(result.bookingId, bookingId);
    assert.equal(result.amount, 150000);
    assert.equal(result.transactionNo, '14567890');
  });

  it('từ chối giao dịch khi chữ ký vnp_SecureHash bị giả mạo', () => {
    const result = vnpayService.verifyReturnUrl({
      vnp_Amount: '15000000',
      vnp_ResponseCode: '00',
      vnp_TxnRef: '65f123456789012345678901_1710000000000',
      vnp_SecureHash: 'tampered_invalid_signature',
    });
    assert.equal(result.isValid, false);
    assert.equal(result.isSuccess, false);
  });

  it('chặn hoàn toàn cờ mô phỏng isMock=true khi chạy ở môi trường production', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const result = vnpayService.verifyReturnUrl({
        isMock: 'true',
        vnp_Amount: '15000000',
        vnp_ResponseCode: '00',
        vnp_TxnRef: '65f123456789012345678901_1710000000000',
      });
      assert.equal(result.isValid, false);
      assert.equal(result.isSuccess, false);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('chuẩn hóa địa chỉ IPv6 localhost (::1 / ::ffff:) sang IPv4 và làm sạch OrderInfo không dấu chuẩn cổng ngân hàng', () => {
    assert.equal(vnpayService.normalizeClientIp('::1'), '127.0.0.1');
    assert.equal(vnpayService.normalizeClientIp('::ffff:192.168.1.25'), '192.168.1.25');
    assert.equal(vnpayService.normalizeClientIp('10.0.0.5, 172.16.0.1'), '10.0.0.5');

    const cleanInfo = vnpayService.sanitizeOrderInfo('Cọc tiền sân Đá Bóng #A12B & Thuê vợt?');
    assert.equal(cleanInfo, 'Coc tien san Da Bong A12B Thue vot');
  });

  it('từ chối tạo URL VNPay nếu số tiền nhỏ hơn mức tối thiểu 5.000 VNĐ của cổng thanh toán', () => {
    assert.throws(
      () =>
        vnpayService.createPaymentUrl({
          bookingId: 'RENT-65f123456789012345678901',
          amount: 2000,
        }),
      /5\.000/
    );
  });
});
