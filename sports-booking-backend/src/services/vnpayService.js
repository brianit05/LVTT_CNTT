const crypto = require('crypto');
const vnpayConfig = require('../config/vnpayConfig');

// Chuẩn hóa địa chỉ IPv4 cho tham số vnp_IpAddr
function normalizeClientIp(rawIp = '') {
  const firstIp = String(rawIp || '')
    .split(',')[0]
    .trim();
  if (!firstIp || firstIp === '::1' || firstIp === '0:0:0:0:0:0:0:1') {
    return '127.0.0.1';
  }
  if (firstIp.startsWith('::ffff:')) {
    return firstIp.slice(7);
  }
  if (firstIp.includes(':')) {
    return '127.0.0.1';
  }
  return firstIp;
}

// Chuyển nội dung đơn hàng sang ASCII không dấu chuẩn VNPay
function sanitizeOrderInfo(text = '') {
  const clean = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'))
    .replace(/[^a-zA-Z0-9\s\-_.:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
  return clean || 'Thanh toan giao dich PlayNEX';
}

// Sắp xếp tham số theo bảng chữ cái chuẩn VNPay 2.1.0
function sortObject(obj) {
  const sorted = {};
  const str = [];
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      str.push(encodeURIComponent(key));
    }
  }
  str.sort();
  for (let i = 0; i < str.length; i += 1) {
    sorted[str[i]] = encodeURIComponent(obj[decodeURIComponent(str[i])]).replace(/%20/g, '+');
  }
  return sorted;
}

function stringifyParams(params) {
  return Object.keys(params)
    .map((key) => `${key}=${params[key]}`)
    .join('&');
}

// Định dạng thời gian yyyyMMddHHmmss theo múi giờ GMT+7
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

//công thức chữ ký số thanh toán VNPay v2.1.0 (HMAC-SHA512)
function createPaymentUrl({
  bookingId,
  amount,
  orderInfo = '',
  ipAddr = '127.0.0.1',
  bankCode = '',
  locale = 'vn',
  returnUrl = vnpayConfig.vnp_ReturnUrl,
  expireMinutes = 15,
}) {
  const tmnCode = vnpayConfig.vnp_TmnCode;
  const secretKey = vnpayConfig.vnp_HashSecret;
  let vnpUrl = vnpayConfig.vnp_Url;

  if (!tmnCode || !secretKey) {
    const err = new Error('Chưa cấu hình VNP_TMN_CODE hoặc VNP_HASH_SECRET cho cổng VNPay');
    err.statusCode = 500;
    throw err;
  }

  const numericAmount = Math.round(Number(amount || 0));
  if (numericAmount < 5000) {
    const err = new Error('Số tiền giao dịch qua cổng VNPay tối thiểu là 5.000 VNĐ');
    err.statusCode = 400;
    throw err;
  }

  const holdMins = Number(expireMinutes) > 0 ? Number(expireMinutes) : 15;
  const now = new Date();
  const createDate = formatDateToVNPayString(now);
  const expireDate = formatDateToVNPayString(new Date(now.getTime() + holdMins * 60 * 1000));
  const txnRef = `${bookingId}_${now.getTime()}`;

  let vnp_Params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: tmnCode,
    vnp_Locale: locale || 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: sanitizeOrderInfo(orderInfo || `Thanh toan tien coc san PlayNEX Don hang ${bookingId}`),
    vnp_OrderType: 'other',
    vnp_Amount: numericAmount * 100,
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: normalizeClientIp(ipAddr),
    vnp_CreateDate: createDate,
    vnp_ExpireDate: expireDate,
  };

  if (bankCode && bankCode.trim() !== '') {
    vnp_Params.vnp_BankCode = bankCode.trim();
  }

  vnp_Params = sortObject(vnp_Params);
  const signData = stringifyParams(vnp_Params);
  const hmac = crypto.createHmac('sha512', secretKey);
  const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

  vnp_Params.vnp_SecureHash = signed;
  vnpUrl += '?' + stringifyParams(vnp_Params);

  return { paymentUrl: vnpUrl, txnRef, createDate, expireDate };
}

// Xác thực chữ ký số HMAC-SHA512 phản hồi từ VNPay
function verifyReturnUrl(vnpParams = {}) {
  if (vnpParams && (vnpParams.isMock === 'true' || vnpParams.isMock === true)) {
    if (process.env.NODE_ENV === 'production' || process.env.ALLOW_VNPAY_MOCK === 'false') {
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
      isMock: true,
      bookingId,
      txnRef: rawTxnRef,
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

  if (!secretKey || !secureHash) {
    return {
      isValid: false,
      isSuccess: false,
      bookingId: '',
      amount: 0,
      responseCode: '97',
      transactionStatus: '97',
    };
  }

  const cloneParams = { ...vnpParams };
  delete cloneParams.vnp_SecureHash;
  delete cloneParams.vnp_SecureHashType;

  const sortedParams = sortObject(cloneParams);
  const signData = stringifyParams(sortedParams);

  const hmac = crypto.createHmac('sha512', secretKey);
  const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

  const hashBufA = Buffer.from(String(secureHash).toLowerCase(), 'utf-8');
  const hashBufB = Buffer.from(String(signed).toLowerCase(), 'utf-8');
  const isValid =
    hashBufA.length === hashBufB.length && crypto.timingSafeEqual(hashBufA, hashBufB);

  const rawTxnRef = vnpParams.vnp_TxnRef || '';
  const bookingId = rawTxnRef.split('_')[0];

  const responseCode = vnpParams.vnp_ResponseCode;
  const transactionStatus = vnpParams.vnp_TransactionStatus;
  const isSuccess = Boolean(isValid && responseCode === '00' && (transactionStatus === '00' || !transactionStatus));

  return {
    isValid,
    isSuccess,
    isMock: false,
    bookingId,
    txnRef: rawTxnRef,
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

// Truy vấn trạng thái giao dịch trực tiếp từ máy chủ VNPay (QueryDR)
async function queryTransaction({ txnRef, transDate, orderInfo = 'Doi soat giao dich PlayNEX', ipAddr = '127.0.0.1' }) {
  const tmnCode = vnpayConfig.vnp_TmnCode;
  const secretKey = vnpayConfig.vnp_HashSecret;
  const apiUrl = vnpayConfig.vnp_Api;

  if (!txnRef || !transDate) {
    const err = new Error('Thiếu mã tham chiếu vnp_TxnRef hoặc thời gian giao dịch vnp_TransactionDate');
    err.statusCode = 400;
    throw err;
  }

  const vnp_RequestId = `${Date.now()}${Math.floor(100 + Math.random() * 900)}`;
  const vnp_Version = '2.1.0';
  const vnp_Command = 'querydr';
  const vnp_CreateDate = formatDateToVNPayString(new Date());
  const cleanIp = normalizeClientIp(ipAddr);
  const cleanOrderInfo = sanitizeOrderInfo(orderInfo);

  const rawSignData = [
    vnp_RequestId,
    vnp_Version,
    vnp_Command,
    tmnCode,
    txnRef,
    transDate,
    vnp_CreateDate,
    cleanIp,
    cleanOrderInfo,
  ].join('|');

  const vnp_SecureHash = crypto
    .createHmac('sha512', secretKey)
    .update(Buffer.from(rawSignData, 'utf-8'))
    .digest('hex');

  const payload = {
    vnp_RequestId,
    vnp_Version,
    vnp_Command,
    vnp_TmnCode: tmnCode,
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: cleanOrderInfo,
    vnp_TransactionDate: transDate,
    vnp_CreateDate,
    vnp_IpAddr: cleanIp,
    vnp_SecureHash,
  };

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const err = new Error(`Máy chủ đối soát VNPay phản hồi HTTP ${response.status}`);
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  const isSuccess = data?.vnp_ResponseCode === '00' && data?.vnp_TransactionStatus === '00';

  return {
    raw: data,
    responseCode: data?.vnp_ResponseCode || '',
    message: data?.vnp_Message || '',
    transactionStatus: data?.vnp_TransactionStatus || '',
    isSuccess,
    txnRef: data?.vnp_TxnRef || txnRef,
    bookingId: String(data?.vnp_TxnRef || txnRef).split('_')[0],
    amount: data?.vnp_Amount ? Number(data.vnp_Amount) / 100 : 0,
    bankCode: data?.vnp_BankCode || '',
    transactionNo: data?.vnp_TransactionNo || '',
    payDate: data?.vnp_PayDate || transDate,
    orderInfo: data?.vnp_OrderInfo || cleanOrderInfo,
  };
}

module.exports = {
  createPaymentUrl,
  verifyReturnUrl,
  queryTransaction,
  normalizeClientIp,
  sanitizeOrderInfo,
  sortObject,
  formatDateToVNPayString,
};
