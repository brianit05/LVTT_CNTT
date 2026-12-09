require('dotenv').config();

module.exports = {
  get vnp_TmnCode() {
    return (process.env.VNP_TMN_CODE || 'GTEPNDZE').trim();
  },
  get vnp_HashSecret() {
    return (process.env.VNP_HASH_SECRET || '').trim();
  },
  get vnp_Url() {
    return (process.env.VNP_URL || 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html').trim();
  },
  get vnp_Api() {
    return (process.env.VNP_API || 'https://sandbox.vnpaytest.vn/merchant_webapi/api/transaction').trim();
  },
  get vnp_ReturnUrl() {
    return (process.env.VNP_RETURN_URL || 'http://localhost:5173/payment/vnpay-return').trim();
  },
};
