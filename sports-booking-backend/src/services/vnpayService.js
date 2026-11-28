const crypto = require('crypto');
const vnpayConfig = require('../config/vnpayConfig');

/**
 * Helper sắp xếp các thuộc tính của object theo thứ tự bảng chữ cái key
 */
function sortObject(obj) {
  const sorted = {};
  const str = [];
  let key;
  for (key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      str.push(encodeURIComponent(key));
    }
  }
  str.sort();
  for (key = 0; key < str.length; key++) {
    sorted[str[key]] = encodeURIComponent(obj[str[key]]).replace(/%20/g, '+');
  }
  return sorted;
}

/**
 * Nối các params thành chuỗi URL query string
 */
function stringifyParams(params) {
  return Object.keys(params)
    .map((key) => `${key}=${params[key]}`)
    .join('&');
}

/**
 * Format Date thành định dạng yyyyMMddHHmmss (GMT+7)
 */
function formatDateToVNPayString(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const partMap = {};
  for (const { type, value } of parts) {
    partMap[type] = value;
  }
  let hour = partMap.hour;
  if (hour === '24') hour = '00';
  return `${partMap.year}${partMap.month}${partMap.day}${hour}${partMap.minute}${partMap.second}`;
}

/**
 * Tạo URL thanh toán VNPay Sandbox
 */
function createPaymentUrl({
  bookingId,
  amount,
  orderInfo = '',
  ipAddr = '127.0.0.1',
  bankCode = '',
  locale = 'vn',
  returnUrl = vnpayConfig.vnp_ReturnUrl,
}) {
  const tmnCode = vnpayConfig.vnp_TmnCode;
  const secretKey = vnpayConfig.vnp_HashSecret;
  let vnpUrl = vnpayConfig.vnp_Url;

  const createDate = formatDateToVNPayString(new Date());
  const expireDate = formatDateToVNPayString(new Date(Date.now() + 15 * 60 * 1000));
  const txnRef = bookingId + '_' + Date.now();

  let vnp_Params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: tmnCode,
    vnp_Locale: locale || 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: orderInfo || ('Thanh toan tien coc san PlayNEX - Don hang #' + bookingId),
    vnp_OrderType: 'other',
    vnp_Amount: Math.round(amount * 100),
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: ipAddr || '127.0.0.1',
    vnp_CreateDate: createDate,
    vnp_ExpireDate: expireDate,
  };

  if (bankCode && bankCode.trim() !== '') {
    vnp_Params.vnp_BankCode = bankCode;
  }

  vnp_Params = sortObject(vnp_Params);
  const signData = stringifyParams(vnp_Params);
  const hmac = crypto.createHmac('sha512', secretKey);
  const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

  vnp_Params.vnp_SecureHash = signed;
  vnpUrl += '?' + stringifyParams(vnp_Params);

  return { paymentUrl: vnpUrl, txnRef };
}

/**
 * Xác thực dữ liệu trả về từ VNPay (Return URL hoặc IPN)
 */
function verifyReturnUrl(vnpParams) {
  // Chế độ mô phỏng cổng thanh toán CHỈ cho phép ở môi trường phi-production (development/test)
  if (vnpParams && (vnpParams.isMock === 'true' || vnpParams.isMock === true)) {
    if (process.env.NODE_ENV === 'production') {
      return {
        isValid: false,
        isSuccess: false,
        bookingId: '',
        amount: 0,
        responseCode: '97',
        transactionStatus: '97',
      };
    }

    const rawTxnRef = vnpParams.vnp_TxnRef || '';
    const bookingId = rawTxnRef.split('_')[0];
    return {
      isValid: true,
      isSuccess: vnpParams.vnp_ResponseCode ? vnpParams.vnp_ResponseCode === '00' : true,
      bookingId,
      amount: vnpParams.vnp_Amount ? Number(vnpParams.vnp_Amount) / 100 : 0,
      bankCode: vnpParams.vnp_BankCode || 'VNPAYQR',
      transactionNo: vnpParams.vnp_TransactionNo || `${Math.floor(10000000 + Math.random() * 90000000)}`,
      cardType: vnpParams.vnp_CardType || 'QR',
      payDate: vnpParams.vnp_PayDate || formatDateToVNPayString(new Date()),
      orderInfo: vnpParams.vnp_OrderInfo || '',
      responseCode: vnpParams.vnp_ResponseCode || '00',
      transactionStatus: vnpParams.vnp_TransactionStatus || '00',
    };
  }

  const secretKey = vnpayConfig.vnp_HashSecret;
  const secureHash = vnpParams.vnp_SecureHash;

  const cloneParams = { ...vnpParams };
  delete cloneParams.vnp_SecureHash;
  delete cloneParams.vnp_SecureHashType;

  const sortedParams = sortObject(cloneParams);
  const signData = stringifyParams(sortedParams);

  const hmac = crypto.createHmac('sha512', secretKey);
  const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

  const isValid = Boolean(secureHash && secureHash.toLowerCase() === signed.toLowerCase());
  const rawTxnRef = vnpParams.vnp_TxnRef || '';
  const bookingId = rawTxnRef.split('_')[0];

  const responseCode = vnpParams.vnp_ResponseCode;
  const transactionStatus = vnpParams.vnp_TransactionStatus;
  const isSuccess = Boolean(isValid && responseCode === '00' && (transactionStatus === '00' || !transactionStatus));

  return {
    isValid,
    isSuccess,
    bookingId,
    amount: vnpParams.vnp_Amount ? Number(vnpParams.vnp_Amount) / 100 : 0,
    bankCode: vnpParams.vnp_BankCode || '',
    transactionNo: vnpParams.vnp_TransactionNo || '',
    cardType: vnpParams.vnp_CardType || '',
    payDate: vnpParams.vnp_PayDate || '',
    orderInfo: vnpParams.vnp_OrderInfo || '',
    responseCode,
    transactionStatus,
  };
}

module.exports = {
  createPaymentUrl,
  verifyReturnUrl,
  sortObject,
  formatDateToVNPayString,
};
