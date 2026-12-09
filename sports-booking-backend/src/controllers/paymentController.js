const Booking = require('../models/Booking');
const EquipmentRental = require('../models/EquipmentRental');
const bookingService = require('../services/bookingService');
const vnpayService = require('../services/vnpayService');
const notificationService = require('../services/notificationService');
const systemSettingService = require('../services/systemSettingService');
const { BOOKING_STATUS, PAYMENT_METHODS, ROLES, HTTP_STATUS } = require('../constants');

const extractClientIp = (req) =>
  req.headers['x-forwarded-for'] ||
  req.connection?.remoteAddress ||
  req.socket?.remoteAddress ||
  '127.0.0.1';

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
 * Ghi nhận thanh toán phiếu thuê dụng cụ độc lập thành công (idempotent)
 */
const applyEquipmentRentalConfirmation = async (rental, verifyResult) => {
  const { amount, transactionNo } = verifyResult;
  const expectedAmount = Math.round(Number(rental.rental_fee_total || 0));

  if (expectedAmount > 0 && Math.round(amount) !== expectedAmount) {
    const err = new Error(
      `Số tiền thanh toán (${amount} VNĐ) không khớp với phí thuê dụng cụ (${expectedAmount} VNĐ)`
    );
    err.statusCode = HTTP_STATUS.BAD_REQUEST;
    err.vnpCode = '04';
    throw err;
  }

  if (rental.paid) {
    return { alreadyPaid: true, expectedAmount };
  }

  rental.payment_method = 'vnpay';
  rental.paid = true;
  rental.vnpay_transaction_no = transactionNo || rental.vnpay_transaction_no || '';
  await rental.save();

  const customerId = rental.user_id?._id || rental.user_id;
  const customerName = rental.user_id?.name || rental.customer_name || 'Khách hàng';
  const venueName = rental.venue_id?.name || 'PlayNEX';
  const ownerId = rental.venue_id?.owner_id;
  const formattedAmount = new Intl.NumberFormat('vi-VN').format(expectedAmount || amount);

  try {
    await notificationService.createNotification({
      user_id: customerId,
      type: 'BOOKING_CONFIRMED',
      title: 'Thanh toán thuê dụng cụ qua VNPay thành công',
      message: `Phiếu thuê ${rental.rental_code} (${formattedAmount} VNĐ) tại ${venueName} đã được thanh toán trực tuyến thành công!`,
      targetId: rental._id,
      targetUrl: '/my-bookings',
      actorId: ownerId || customerId,
      actorName: venueName,
      metadata: { rentalId: rental._id, rentalCode: rental.rental_code, vnpayTransactionNo: transactionNo },
    });
    if (ownerId) {
      await notificationService.createNotification({
        user_id: ownerId,
        type: 'BOOKING_CREATED',
        title: 'Khách đã thanh toán phiếu thuê dụng cụ qua VNPay',
        message: `Khách hàng ${customerName} vừa thanh toán ${formattedAmount} VNĐ qua VNPay cho phiếu thuê dụng cụ ${rental.rental_code}.`,
        targetId: rental._id,
        targetUrl: '/owner/dashboard',
        actorId: customerId,
        actorName: customerName,
        metadata: { rentalId: rental._id, rentalCode: rental.rental_code, vnpayTransactionNo: transactionNo },
      });
    }
  } catch (notifErr) {
    console.error('Lỗi gửi thông báo thanh toán phiếu thuê dụng cụ:', notifErr.message);
  }

  return { alreadyPaid: false, expectedAmount };
};

/**
 * Ghi nhận thanh toán cọc đặt sân thành công một cách bất biến (idempotent) và phát thông báo chuẩn Schema
 */
const applyDepositConfirmation = async (booking, verifyResult) => {
  const { amount, transactionNo, bankCode, payDate, orderInfo } = verifyResult;
  const { groupBookings, expectedDeposit } = await loadBookingGroupContext(booking);

  if (expectedDeposit > 0 && Math.round(amount) !== Math.round(expectedDeposit)) {
    const err = new Error(
      `Số tiền thanh toán (${amount} VNĐ) không khớp với số tiền cọc đơn hàng (${expectedDeposit} VNĐ)`
    );
    err.statusCode = HTTP_STATUS.BAD_REQUEST;
    err.vnpCode = '04';
    throw err;
  }

  if (booking.deposit_paid) {
    return { alreadyPaid: true, expectedDeposit, lateConflictRefund: false };
  }

  const paidAt = new Date();
  const groupIds = groupBookings.map((item) => item._id);
  let hasSlotConflictAfterExpiry = false;

  if (groupBookings.some((item) => item.status === BOOKING_STATUS.CANCELLED)) {
    for (const item of groupBookings) {
      const conflict = await Booking.exists({
        _id: { $nin: groupIds },
        court_id: item.court_id?._id || item.court_id,
        status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] },
        start_time: { $lt: item.end_time },
        end_time: { $gt: item.start_time },
      });
      if (conflict) {
        hasSlotConflictAfterExpiry = true;
        break;
      }
    }
  }

  const customerId = booking.user_id?._id || booking.user_id;
  const customerName = booking.user_id?.name || 'Khách hàng';
  const venueName = booking.venue_id?.name || 'PlayNEX';
  const ownerId = booking.venue_id?.owner_id;
  const formattedAmount = new Intl.NumberFormat('vi-VN').format(expectedDeposit || amount);

  if (hasSlotConflictAfterExpiry) {
    const conflictDisputeReason =
      'Thanh toán VNPay phản hồi muộn sau khi hết hạn giữ chỗ và sân đã có người khác đặt — Chờ hoàn cọc';
    for (const item of groupBookings) {
      item.deposit_paid = true;
      item.deposit_paid_at = paidAt;
      item.vnpay_transaction_no = transactionNo;
      item.vnpay_bank_code = bankCode;
      item.vnpay_pay_date = payDate;
      item.vnpay_order_info = orderInfo;
      item.payment_method = PAYMENT_METHODS.VNPAY;
      item.status = BOOKING_STATUS.CANCELLED;
      item.dispute_status = 'reported';
      item.dispute_reason = conflictDisputeReason;
      await item.save();
    }

    Object.assign(booking, {
      deposit_paid: true,
      deposit_paid_at: paidAt,
      vnpay_transaction_no: transactionNo,
      vnpay_bank_code: bankCode,
      vnpay_pay_date: payDate,
      vnpay_order_info: orderInfo,
      payment_method: PAYMENT_METHODS.VNPAY,
      status: BOOKING_STATUS.CANCELLED,
      dispute_status: 'reported',
      dispute_reason: conflictDisputeReason,
    });

    try {
      await notificationService.createNotification({
        user_id: customerId,
        type: 'BOOKING_DISPUTE',
        title: 'Đã ghi nhận tiền cọc VNPay — Đang xử lý hoàn tiền tự động',
        message: `Giao dịch ${formattedAmount} VNĐ tại ${venueName} phản hồi sau khi hết hạn giữ chỗ và khung giờ đã có người đặt. Hệ thống đã tự động tạo hồ sơ hoàn cọc ưu tiên cho bạn.`,
        targetId: booking._id,
        targetUrl: '/my-bookings',
        actorId: null,
        actorName: 'Hệ thống PlayNEX',
        metadata: { bookingId: booking._id, vnpayTransactionNo: transactionNo },
      });
      await notificationService.createNotification({
        user_id: null,
        type: 'BOOKING_DISPUTE',
        title: 'Cần hoàn cọc do VNPay phản hồi muộn trùng lịch',
        message: `Đơn #${String(booking._id).slice(-6).toUpperCase()} (${customerName}) thanh toán VNPay muộn sau khi hết hạn giữ chỗ và sân đã có khách khác đặt. Cần duyệt hoàn cọc ${formattedAmount} VNĐ.`,
        targetId: booking._id,
        targetUrl: `/admin/bookings/${booking._id}`,
        actorId: customerId,
        actorName: customerName,
        metadata: { bookingId: booking._id, vnpayTransactionNo: transactionNo },
      });
    } catch (notifErr) {
      console.error('Lỗi gửi thông báo hoàn cọc VNPay muộn:', notifErr.message);
    }

    return { alreadyPaid: false, expectedDeposit, lateConflictRefund: true };
  }

  for (const item of groupBookings) {
    item.deposit_paid = true;
    item.deposit_paid_at = paidAt;
    item.vnpay_transaction_no = transactionNo;
    item.vnpay_bank_code = bankCode;
    item.vnpay_pay_date = payDate;
    item.vnpay_order_info = orderInfo;
    item.payment_method = PAYMENT_METHODS.VNPAY;
    if (item.status === BOOKING_STATUS.PENDING || item.status === BOOKING_STATUS.CANCELLED) {
      item.status = BOOKING_STATUS.CONFIRMED;
      item.cancel_reason = '';
    }
    await item.save();
  }

  booking.deposit_paid = true;
  booking.deposit_paid_at = paidAt;
  booking.vnpay_transaction_no = transactionNo;
  booking.vnpay_bank_code = bankCode;
  booking.vnpay_pay_date = payDate;
  booking.vnpay_order_info = orderInfo;
  booking.payment_method = PAYMENT_METHODS.VNPAY;
  if (booking.status === BOOKING_STATUS.PENDING || booking.status === BOOKING_STATUS.CANCELLED) {
    booking.status = BOOKING_STATUS.CONFIRMED;
    booking.cancel_reason = '';
  }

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

  try {
    if (ownerId) {
      await notificationService.createNotification({
        user_id: ownerId,
        type: 'BOOKING_CREATED',
        title: 'Khách hàng đã đặt cọc sân qua VNPay',
        message: `Khách hàng ${customerName} đã thanh toán cọc ${formattedAmount} VNĐ cho đơn đặt sân ngày ${new Date(booking.start_time).toLocaleDateString('vi-VN')}.`,
        targetId: booking._id,
        targetUrl: '/owner/dashboard',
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

    const ipAddr = extractClientIp(req);
    const { vnpayHoldMinutes } = await systemSettingService.getPlatformSettings();
    const orderInfo = `Coc tien san PlayNEX Don ${booking._id.toString().slice(-6).toUpperCase()}`;

    const { paymentUrl, txnRef, createDate, expireDate } = vnpayService.createPaymentUrl({
      bookingId: booking._id.toString(),
      amount: totalDepositAmount,
      orderInfo,
      ipAddr,
      bankCode: bank_code || '',
      expireMinutes: vnpayHoldMinutes || 15,
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Tạo liên kết thanh toán VNPay thành công',
      data: {
        paymentUrl,
        txnRef,
        createDate,
        expireDate,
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
 * @route   POST /api/payment/create-rental-vnpay-url
 * @access  Private
 */
const createEquipmentRentalVNPayUrl = async (req, res, next) => {
  try {
    const { rental_id, bank_code } = req.body;
    const rental = await EquipmentRental.findById(rental_id).populate('venue_id');
    if (!rental) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ success: false, message: 'Không tìm thấy phiếu thuê dụng cụ' });
    }

    const isRenter = String(rental.user_id) === String(req.user._id);
    const isAdmin = req.user.role === ROLES.ADMIN;
    if (!isRenter && !isAdmin) {
      return res.status(HTTP_STATUS.FORBIDDEN).json({ success: false, message: 'Bạn không có quyền thanh toán cho phiếu thuê này' });
    }

    if (rental.status === 'cancelled') {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Phiếu thuê dụng cụ đã bị hủy' });
    }

    if (rental.paid) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: 'Phiếu thuê dụng cụ này đã được thanh toán' });
    }

    const amount = Math.round(Number(rental.rental_fee_total || 0));
    if (amount < 5000) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'Phí thuê dụng cụ dưới 5.000 VNĐ, vui lòng thanh toán trực tiếp tại quầy lễ tân.',
      });
    }

    rental.payment_method = 'vnpay';
    await rental.save();

    const ipAddr = extractClientIp(req);
    const { vnpayHoldMinutes } = await systemSettingService.getPlatformSettings();
    const orderInfo = `Thanh toan thue dung cu PlayNEX Phieu ${rental.rental_code}`;

    const { paymentUrl, txnRef, createDate, expireDate } = vnpayService.createPaymentUrl({
      bookingId: `RENT-${rental._id.toString()}`,
      amount,
      orderInfo,
      ipAddr,
      bankCode: bank_code || '',
      expireMinutes: vnpayHoldMinutes || 15,
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Tạo liên kết thanh toán VNPay cho phiếu thuê dụng cụ thành công',
      data: {
        paymentUrl,
        txnRef,
        createDate,
        expireDate,
        amount,
        orderInfo,
        rental,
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
    const targetVenueId = req.body?.venueId ? String(req.body.venueId).trim() : '';
    const report = await bookingService.getOwnerRevenueReport(req.user._id);

    let unsettledCommission = 0;
    if (targetVenueId) {
      const targetVenueRow = (report?.venuesReport || []).find(
        (v) => String(v._id) === targetVenueId
      );
      if (!targetVenueRow) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({
          success: false,
          message: 'Không tìm thấy cơ sở sân cần quyết toán hoa hồng.',
        });
      }
      unsettledCommission = Math.round(Number(targetVenueRow.unsettledCommission || 0));
    } else {
      unsettledCommission = Math.round(Number(report?.totals?.unsettledCommission || 0));
    }

    if (unsettledCommission <= 0) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        message: 'Hiện không có khoản hoa hồng nào cần quyết toán.',
      });
    }

    const ipAddr = extractClientIp(req);
    const commRefId = targetVenueId
      ? `COMM-${String(req.user._id)}-${targetVenueId}`
      : `COMM-${String(req.user._id)}`;
    const orderInfo = `Quyet toan hoa hong PlayNEX Chu san ${String(req.user._id).slice(-6).toUpperCase()}`;
    const { paymentUrl, txnRef, createDate, expireDate } = vnpayService.createPaymentUrl({
      bookingId: commRefId,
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
        createDate,
        expireDate,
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
        message: 'Chữ ký số HMAC-SHA512 của giao dịch VNPay không hợp lệ (Invalid Checksum)',
        data: verifyResult,
      });
    }

    const { bookingId, isSuccess } = verifyResult;

    // 1. Luồng quyết toán hoa hồng sàn cho Chủ sân (COMM-<ownerId> hoặc COMM-<ownerId>-<venueId>)
    if (String(bookingId || '').startsWith('COMM-')) {
      const [ownerId, targetVenueId] = String(bookingId).slice(5).split('-');
      if (isSuccess) {
        const settlement = await bookingService.settleCommissionToSystem(ownerId, {
          venueId: targetVenueId || undefined,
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

    // 2. Luồng thanh toán phiếu thuê dụng cụ độc lập (RENT-<rentalId>)
    if (String(bookingId || '').startsWith('RENT-')) {
      const rentalId = String(bookingId).slice(5);
      const rental = await EquipmentRental.findById(rentalId).populate('venue_id').populate('user_id');
      if (!rental) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({
          success: false,
          message: 'Không tìm thấy phiếu thuê dụng cụ tương ứng với giao dịch này',
          data: verifyResult,
        });
      }
      if (isSuccess) {
        await applyEquipmentRentalConfirmation(rental, verifyResult);
        return res.status(HTTP_STATUS.OK).json({
          success: true,
          message: `Thanh toán phiếu thuê dụng cụ ${rental.rental_code} qua VNPay thành công!`,
          data: {
            ...verifyResult,
            isEquipmentRental: true,
            rental,
          },
        });
      }
      return res.status(HTTP_STATUS.OK).json({
        success: false,
        message: 'Giao dịch thanh toán phiếu thuê dụng cụ qua VNPay không thành công hoặc đã bị hủy',
        data: {
          ...verifyResult,
          isEquipmentRental: true,
          rental,
        },
      });
    }

    // 3. Luồng đặt cọc sân (Booking / Group Booking)
    const booking = await Booking.findById(bookingId).populate('court_id').populate('venue_id').populate('user_id');
    if (!booking) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        message: 'Không tìm thấy đơn đặt sân tương ứng với giao dịch này',
        data: verifyResult,
      });
    }

    if (isSuccess) {
      const confirmInfo = await applyDepositConfirmation(booking, verifyResult);

      if (confirmInfo?.lateConflictRefund) {
        return res.status(HTTP_STATUS.OK).json({
          success: false,
          message:
            'Giao dịch VNPay phản hồi sau khi hết hạn giữ chỗ và sân vừa có khách khác đặt. Hệ thống đã ghi nhận biên lai và tạo yêu cầu hoàn tiền cọc tự động cho bạn!',
          data: {
            ...verifyResult,
            lateConflictRefund: true,
            booking,
          },
        });
      }

      return res.status(HTTP_STATUS.OK).json({
        success: true,
        message: 'Thanh toán tiền cọc qua cổng VNPay thực tế thành công!',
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
      const [ownerId, targetVenueId] = String(bookingId).slice(5).split('-');
      if (isSuccess) {
        await bookingService.settleCommissionToSystem(ownerId, {
          venueId: targetVenueId || undefined,
          verifiedAmount: verifyResult.amount,
          transactionNo: verifyResult.transactionNo,
        });
        return res.status(HTTP_STATUS.OK).json({ RspCode: '00', Message: 'Commission Confirm Success' });
      }
      return res.status(HTTP_STATUS.OK).json({ RspCode: '00', Message: 'Payment failed acknowledged' });
    }

    if (String(bookingId || '').startsWith('RENT-')) {
      const rentalId = String(bookingId).slice(5);
      const rental = await EquipmentRental.findById(rentalId).populate('venue_id').populate('user_id');
      if (!rental) {
        return res.status(HTTP_STATUS.OK).json({ RspCode: '01', Message: 'Rental not found' });
      }
      if (rental.paid) {
        return res.status(HTTP_STATUS.OK).json({ RspCode: '02', Message: 'Rental already confirmed' });
      }
      if (isSuccess) {
        try {
          await applyEquipmentRentalConfirmation(rental, verifyResult);
          return res.status(HTTP_STATUS.OK).json({ RspCode: '00', Message: 'Confirm Success' });
        } catch (amountErr) {
          if (amountErr.vnpCode === '04') {
            return res.status(HTTP_STATUS.OK).json({ RspCode: '04', Message: 'Invalid amount' });
          }
          throw amountErr;
        }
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

/**
 * @route   POST /api/payment/query-dr
 * @access  Private
 * @desc    Đối soát trực tiếp trạng thái giao dịch với máy chủ VNPay (Server-to-Server QueryDR)
 */
const queryVNPayTransaction = async (req, res, next) => {
  try {
    const { txnRef, transDate, orderInfo } = req.body || {};
    const ipAddr = extractClientIp(req);

    const drResult = await vnpayService.queryTransaction({
      txnRef: String(txnRef || '').trim(),
      transDate: String(transDate || '').trim(),
      orderInfo: orderInfo || `Doi soat giao dich PlayNEX ${txnRef || ''}`,
      ipAddr,
    });

    // Nếu máy chủ VNPay xác nhận giao dịch đã thành công (00), tự động đồng bộ vào CSDL nếu đơn chưa cập nhật
    let syncedOrder = false;
    if (drResult.isSuccess && drResult.bookingId) {
      if (drResult.bookingId.startsWith('COMM-')) {
        const [ownerId, targetVenueId] = drResult.bookingId.slice(5).split('-');
        await bookingService.settleCommissionToSystem(ownerId, {
          venueId: targetVenueId || undefined,
          verifiedAmount: drResult.amount,
          transactionNo: drResult.transactionNo,
        });
        syncedOrder = true;
      } else if (drResult.bookingId.startsWith('RENT-')) {
        const rentalId = drResult.bookingId.slice(5);
        const rental = await EquipmentRental.findById(rentalId).populate('venue_id').populate('user_id');
        if (rental && !rental.paid) {
          await applyEquipmentRentalConfirmation(rental, drResult);
          syncedOrder = true;
        }
      } else {
        const booking = await Booking.findById(drResult.bookingId)
          .populate('court_id')
          .populate('venue_id')
          .populate('user_id');
        if (booking && !booking.deposit_paid) {
          await applyDepositConfirmation(booking, drResult);
          syncedOrder = true;
        }
      }
    }

    return res.status(HTTP_STATUS.OK).json({
      success: true,
      message: drResult.isSuccess
        ? 'Đối soát thành công: Máy chủ VNPay xác nhận giao dịch đã thanh toán hợp lệ.'
        : `Kết quả đối soát từ máy chủ VNPay: ${drResult.message || `Mã phản hồi ${drResult.responseCode || 'N/A'}`}`,
      data: {
        ...drResult,
        syncedOrder,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createVNPayPaymentUrl,
  createEquipmentRentalVNPayUrl,
  createCommissionVNPayUrl,
  handleVNPayReturn,
  handleVNPayIPN,
  queryVNPayTransaction,
};
