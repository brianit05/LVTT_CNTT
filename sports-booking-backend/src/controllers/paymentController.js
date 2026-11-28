const Booking = require('../models/Booking');
const bookingService = require('../services/bookingService');
const vnpayService = require('../services/vnpayService');
const notificationService = require('../services/notificationService');
const { BOOKING_STATUS, PAYMENT_METHODS, ROLES, HTTP_STATUS } = require('../constants');

/**
 * Tính tổng tiền cọc và danh sách đơn cần đồng bộ (hỗ trợ cả đơn lẻ và nhóm đặt nhiều sân group_id)
 */
const loadBookingGroupContext = async (booking) => {
  if (booking.group_id) {
    const groupBookings = await Booking.find({ group_id: booking.group_id });
    const totalPrice = groupBookings.reduce((sum, item) => sum + Number(item.total_price || 0), 0);
    const expectedDeposit = groupBookings.reduce((sum, item) => sum + Number(item.deposit_amount || 0), 0);
    return { groupBookings, totalPrice, expectedDeposit };
  }
  return {
    groupBookings: [booking],
    totalPrice: Number(booking.total_price || 0),
    expectedDeposit: Number(booking.deposit_amount || 0),
  };
};

/**
 * Ghi nhận thanh toán cọc thành công một cách bất biến (idempotent) và phát thông báo chuẩn Schema
 */
const applyDepositConfirmation = async (booking, verifyResult) => {
  const { amount, transactionNo, bankCode, payDate, orderInfo } = verifyResult;
  const { groupBookings, expectedDeposit } = await loadBookingGroupContext(booking);

  // Kiểm tra số tiền thanh toán khớp với tiền cọc đã tính trên hệ thống
  if (expectedDeposit > 0 && Math.round(amount) !== Math.round(expectedDeposit)) {
    const err = new Error(`Số tiền thanh toán (${amount} VNĐ) không khớp với số tiền cọc đơn hàng (${expectedDeposit} VNĐ)`);
    err.statusCode = HTTP_STATUS.BAD_REQUEST;
    err.vnpCode = '04';
    throw err;
  }

  if (booking.deposit_paid) {
    return { alreadyPaid: true, expectedDeposit };
  }

  const paidAt = new Date();
  for (const item of groupBookings) {
    item.deposit_paid = true;
    item.deposit_paid_at = paidAt;
    item.vnpay_transaction_no = transactionNo;
    item.vnpay_bank_code = bankCode;
    item.vnpay_pay_date = payDate;
    item.vnpay_order_info = orderInfo;
    item.payment_method = PAYMENT_METHODS.VNPAY;
    if (item.status === BOOKING_STATUS.PENDING) {
      item.status = BOOKING_STATUS.CONFIRMED;
    }
    await item.save();
  }

  // Đồng bộ lại instance hiện tại để trả về response
  booking.deposit_paid = true;
  booking.deposit_paid_at = paidAt;
  booking.vnpay_transaction_no = transactionNo;
  booking.vnpay_bank_code = bankCode;
  booking.vnpay_pay_date = payDate;
  booking.vnpay_order_info = orderInfo;
  booking.payment_method = PAYMENT_METHODS.VNPAY;
  if (booking.status === BOOKING_STATUS.PENDING) {
    booking.status = BOOKING_STATUS.CONFIRMED;
  }

  const customerId = booking.user_id?._id || booking.user_id;
  const customerName = booking.user_id?.name || 'Khách hàng';
  const venueName = booking.venue_id?.name || 'PlayNEX';
  const ownerId = booking.venue_id?.owner_id;
  const formattedAmount = new Intl.NumberFormat('vi-VN').format(expectedDeposit || amount);

  // 1. Gửi thông báo chuẩn Schema tới Người đặt sân
  try {
    await notificationService.createNotification({
      user_id: customerId,
      type: 'BOOKING_CONFIRMED',
      title: 'Thanh toán cọc sân thành công',
      message: `Bạn đã thanh toán cọc thành công ${formattedAmount} VNĐ cho đơn đặt sân tại ${venueName}. Đơn đã được xác nhận!`,
      targetId: booking._id,
      targetUrl: '/my-bookings',
      actorId: ownerId || customerId,
      actorName: venueName,
      metadata: {
        bookingId: booking._id,
        depositAmount: expectedDeposit || amount,
        vnpayTransactionNo: transactionNo,
      },
    });
  } catch (notifErr) {
    console.error('Lỗi gửi thông báo cho user sau khi cọc VNPay:', notifErr.message);
  }

  // 2. Gửi thông báo chuẩn Schema tới Chủ sân (Owner)
  try {
    if (ownerId) {
      await notificationService.createNotification({
        user_id: ownerId,
        type: 'BOOKING_CREATED',
        title: 'Khách hàng đã đặt cọc sân qua VNPay',
        message: `Khách hàng ${customerName} đã thanh toán cọc ${formattedAmount} VNĐ cho đơn đặt sân ngày ${new Date(booking.start_time).toLocaleDateString('vi-VN')}.`,
        targetId: booking._id,
        targetUrl: '/dashboard',
        actorId: customerId,
        actorName: customerName,
        metadata: {
          bookingId: booking._id,
          depositAmount: expectedDeposit || amount,
          vnpayTransactionNo: transactionNo,
        },
      });
    }
  } catch (notifErr) {
    console.error('Lỗi gửi thông báo cho owner sau khi cọc VNPay:', notifErr.message);
  }

  return { alreadyPaid: false, expectedDeposit };
};

/**
 * @route   POST /api/payment/create-vnpay-url
 * @access  Private
 */
const createVNPayPaymentUrl = async (req, res, next) => {
  try {
    const { booking_id, deposit_rate, bank_code } = req.body;

    const booking = await Booking.findById(booking_id).populate('court_id').populate('venue_id');
    if (!booking) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: 'Không tìm thấy đơn đặt sân' });
    }

    const isOwnerOfBooking = booking.user_id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === ROLES.ADMIN;
    if (!isOwnerOfBooking && !isAdmin) {
      return res.status(HTTP_STATUS.FORBIDDEN).json({ success: false, message: 'Bạn không có quyền thanh toán cho đơn này' });
    }

    if (booking.status === BOOKING_STATUS.CANCELLED) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Đơn đặt sân đã bị hủy, không thể thanh toán' });
    }

    if (booking.deposit_paid) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Đơn này đã được thanh toán tiền cọc trước đó' });
    }

    let rate = deposit_rate !== undefined ? Number(deposit_rate) : (booking.deposit_rate || 0.3);
    if (rate <= 0 || rate > 1) rate = 0.3;

    const { groupBookings, totalPrice } = await loadBookingGroupContext(booking);
    let totalDepositAmount = 0;

    for (const item of groupBookings) {
      const itemDeposit = Math.round(Number(item.total_price || 0) * rate);
      totalDepositAmount += itemDeposit;
      item.deposit_rate = rate;
      item.deposit_amount = itemDeposit;
      item.payment_method = PAYMENT_METHODS.VNPAY;
      await item.save();
    }

    const ipAddr =
      req.headers['x-forwarded-for'] ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress ||
      '127.0.0.1';

    const orderInfo = `Coc tien san PlayNEX - Don #${booking._id.toString().slice(-6)}`;

    const { paymentUrl, txnRef } = vnpayService.createPaymentUrl({
      bookingId: booking._id.toString(),
      amount: totalDepositAmount,
      orderInfo,
      ipAddr,
      bankCode: bank_code || '',
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Tạo liên kết thanh toán VNPay thành công',
      data: {
        paymentUrl,
        txnRef,
        deposit_amount: totalDepositAmount,
        deposit_rate: rate,
        total_price: totalPrice,
        booking,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @route   POST /api/payment/create-commission-vnpay-url
 * @access  Private (Owner)
 */
const createCommissionVNPayUrl = async (req, res, next) => {
  try {
    const report = await bookingService.getOwnerRevenueReport(req.user._id);
    const unsettledCommission = Math.round(Number(report?.totals?.unsettledCommission || 0));
    if (unsettledCommission <= 0) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'Hiện không có khoản hoa hồng nào cần quyết toán.',
      });
    }

    const ipAddr =
      req.headers['x-forwarded-for'] ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress ||
      '127.0.0.1';

    const orderInfo = `Quyet toan hoa hong PlayNEX - Chu san #${String(req.user._id).slice(-6).toUpperCase()}`;
    const { paymentUrl, txnRef } = vnpayService.createPaymentUrl({
      bookingId: `COMM-${String(req.user._id)}`,
      amount: unsettledCommission,
      orderInfo,
      ipAddr,
      bankCode: req.body?.bank_code || '',
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Tạo liên kết quyết toán hoa hồng VNPay thành công',
      data: {
        paymentUrl,
        txnRef,
        amount: unsettledCommission,
        orderInfo,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @route   GET /api/payment/vnpay-return
 * @access  Public
 */
const handleVNPayReturn = async (req, res, next) => {
  try {
    const vnpParams = req.query;
    const verifyResult = vnpayService.verifyReturnUrl(vnpParams);

    if (!verifyResult.isValid) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'Chữ ký dữ liệu VNPay không hợp lệ (Invalid Checksum)',
        data: verifyResult,
      });
    }

    const { bookingId, isSuccess } = verifyResult;

    // Luồng quyết toán hoa hồng sàn cho Chủ sân (mã giao dịch bắt đầu bằng COMM-<ownerId>)
    if (String(bookingId || '').startsWith('COMM-')) {
      const ownerId = String(bookingId).slice(5);
      if (isSuccess) {
        const settlement = await bookingService.settleCommissionToSystem(ownerId, {
          verifiedAmount: verifyResult.amount,
          transactionNo: verifyResult.transactionNo,
        });
        return res.status(HTTP_STATUS.OK).json({
          success: true,
          message: settlement.message || 'Quyết toán hoa hồng sàn qua VNPay thành công!',
          data: {
            ...verifyResult,
            isCommissionSettlement: true,
            settlement,
          },
        });
      }
      return res.status(HTTP_STATUS.OK).json({
        success: false,
        message: 'Giao dịch quyết toán hoa hồng qua VNPay không thành công hoặc đã bị hủy',
        data: {
          ...verifyResult,
          isCommissionSettlement: true,
        },
      });
    }

    const booking = await Booking.findById(bookingId).populate('court_id').populate('venue_id').populate('user_id');
    if (!booking) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: 'Không tìm thấy đơn đặt sân tương ứng với giao dịch này',
        data: verifyResult,
      });
    }

    if (isSuccess) {
      await applyDepositConfirmation(booking, verifyResult);

      return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Thanh toán tiền cọc qua VNPay thành công',
        data: {
          ...verifyResult,
          booking,
        },
      });
    }

    return res.status(HTTP_STATUS.OK).json({
      success: false,
      message: 'Giao dịch thanh toán cọc qua VNPay không thành công hoặc đã bị hủy',
      data: {
        ...verifyResult,
        booking,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @route   GET /api/payment/vnpay-ipn
 * @access  Public (VNPay Server Webhook)
 */
const handleVNPayIPN = async (req, res) => {
  try {
    const vnpParams = req.query;
    const verifyResult = vnpayService.verifyReturnUrl(vnpParams);

    if (!verifyResult.isValid) {
      return res.status(HTTP_STATUS.OK).json({ RspCode: '97', Message: 'Checksum failed' });
    }

    const { bookingId, isSuccess } = verifyResult;

    if (String(bookingId || '').startsWith('COMM-')) {
      const ownerId = String(bookingId).slice(5);
      if (isSuccess) {
        await bookingService.settleCommissionToSystem(ownerId, {
          verifiedAmount: verifyResult.amount,
          transactionNo: verifyResult.transactionNo,
        });
        return res.status(HTTP_STATUS.OK).json({ RspCode: '00', Message: 'Commission Confirm Success' });
      }
      return res.status(HTTP_STATUS.OK).json({ RspCode: '00', Message: 'Payment failed acknowledged' });
    }

    const booking = await Booking.findById(bookingId).populate('court_id').populate('venue_id').populate('user_id');

    if (!booking) {
      return res.status(HTTP_STATUS.OK).json({ RspCode: '01', Message: 'Order not found' });
    }

    if (booking.deposit_paid) {
      return res.status(HTTP_STATUS.OK).json({ RspCode: '02', Message: 'Order already confirmed' });
    }

    if (isSuccess) {
      try {
        await applyDepositConfirmation(booking, verifyResult);
        return res.status(HTTP_STATUS.OK).json({ RspCode: '00', Message: 'Confirm Success' });
      } catch (amountErr) {
        if (amountErr.vnpCode === '04') {
          return res.status(HTTP_STATUS.OK).json({ RspCode: '04', Message: 'Invalid amount' });
        }
        throw amountErr;
      }
    }

    return res.status(HTTP_STATUS.OK).json({ RspCode: '00', Message: 'Payment failed acknowledged' });
  } catch (err) {
    console.error('Lỗi xử lý VNPay IPN:', err);
    return res.status(HTTP_STATUS.OK).json({ RspCode: '99', Message: 'Unknown error' });
  }
};

module.exports = {
  createVNPayPaymentUrl,
  createCommissionVNPayUrl,
  handleVNPayReturn,
  handleVNPayIPN,
};
