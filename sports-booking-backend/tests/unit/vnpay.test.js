const { describe, it } = require('node:test');
const assert = require('node:assert');
const vnpayService = require('../../src/services/vnpayService');
const vnpayConfig = require('../../src/config/vnpayConfig');
const crypto = require('crypto');

describe('VNPay Service Unit Tests', () => {
  it('should generate a valid VNPay payment URL with required query parameters and checksum', () => {
    const bookingId = '65f123456789012345678901';
    const amount = 150000;
    const { paymentUrl, txnRef } = vnpayService.createPaymentUrl({
      bookingId,
      amount,
      orderInfo: 'Coc tien san PlayNEX',
    });

    assert.ok(paymentUrl);
    assert.ok(paymentUrl.includes(vnpayConfig.vnp_Url));
    assert.ok(paymentUrl.includes('vnp_Amount=15000000'));
    assert.ok(paymentUrl.includes('vnp_TmnCode=' + vnpayConfig.vnp_TmnCode));
    assert.ok(paymentUrl.includes('vnp_SecureHash='));
    assert.ok(txnRef.includes(bookingId));
  });

  it('should successfully verify a valid simulated VNPay return hash', () => {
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
    const signData = Object.keys(sorted).map(k => `${k}=${sorted[k]}`).join('&');
    const hmac = crypto.createHmac('sha512', vnpayConfig.vnp_HashSecret);
    const secureHash = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    mockParams.vnp_SecureHash = secureHash;

    const result = vnpayService.verifyReturnUrl(mockParams);
    assert.strictEqual(result.isValid, true);
    assert.strictEqual(result.isSuccess, true);
    assert.strictEqual(result.bookingId, bookingId);
    assert.strictEqual(result.amount, 150000);
    assert.strictEqual(result.transactionNo, '14567890');
  });

  it('should reject invalid checksum', () => {
    const mockParams = {
      vnp_Amount: '15000000',
      vnp_ResponseCode: '00',
      vnp_TxnRef: '65f123456789012345678901_1710000000000',
      vnp_SecureHash: 'invalid_tampered_hash_value',
    };

    const result = vnpayService.verifyReturnUrl(mockParams);
    assert.strictEqual(result.isValid, false);
    assert.strictEqual(result.isSuccess, false);
  });
});
