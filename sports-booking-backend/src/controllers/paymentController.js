const Booking = require('../models/Booking');
const Venue = require('../models/Venue');
const User = require('../models/User');
const vnpayService = require('../services/vnpayService');
const notificationService = require('../services/notificationService');

/**
 * @route   POST /api/payment/create-vnpay-url
 * @access  Private
 */
const createVNPayPaymentUrl = async (req, res, next) => {
  try {
    const { booking_id, deposit_rate, bank_code } = req.body;
    if (!booking_id) {
      return res.status(400).json({ success: false, message: 'Thiếu mã đơn đặt sân (booking_id)' });
    }

    const booking = await Booking.findById(booking_id).populate('court_id').populate('venue_id');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đặt sân' });
    }

    // Kiểm tra quyền
    const isOwnerOfBooking = booking.user_id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwnerOfBooking && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền thanh toán cho đơn này' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Đơn đặt sân đã bị hủy, không thể thanh toán' });
    }

    if (booking.deposit_paid) {
      return res.status(400).json({ success: false, message: 'Đơn này đã được thanh toán tiền cọc trước đó' });
    }

    // Tính toán số tiền cọc (nếu truyền deposit_rate thì áp dụng 30%, 50% hoặc 100%)
    let rate = deposit_rate !== undefined ? Number(deposit_rate) : (booking.deposit_rate || 0.3);
    if (rate <= 0 || rate > 1) rate = 0.3;

    const depositAmount = Math.round(booking.total_price * rate);

    booking.deposit_rate = rate;
    booking.deposit_amount = depositAmount;
    booking.payment_method = 'vnpay';
    await booking.save();

    // Lấy IP client
    const ipAddr =
      req.headers['x-forwarded-for'] ||
      req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      req.connection.socket.remoteAddress ||
      '127.0.0.1';

    const orderInfo = `Coc tien san PlayNEX - Don #${booking._id.toString().slice(-6)}`;

    const { paymentUrl, txnRef } = vnpayService.createPaymentUrl({
      bookingId: booking._id.toString(),
      amount: depositAmount,
      orderInfo,
      ipAddr,
      bankCode: bank_code || '',
    });

    res.status(200).json({
      success: true,
      message: 'Tạo liên kết thanh toán VNPay thành công',
      data: {
        paymentUrl,
        txnRef,
        deposit_amount: depositAmount,
        deposit_rate: rate,
        total_price: booking.total_price,
        booking,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @route   GET /api/payment/vnpay-return
 * @access  Public (hoặc Private)
 */
const handleVNPayReturn = async (req, res, next) => {
  try {
    const vnpParams = req.query;
    const verifyResult = vnpayService.verifyReturnUrl(vnpParams);

    if (!verifyResult.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Chữ ký dữ liệu VNPay không hợp lệ (Invalid Checksum)',
        data: verifyResult,
      });
    }

    const { bookingId, isSuccess, amount, transactionNo, bankCode, payDate, orderInfo, responseCode } = verifyResult;

    const booking = await Booking.findById(bookingId).populate('court_id').populate('venue_id').populate('user_id');
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy đơn đặt sân tương ứng với giao dịch này',
        data: verifyResult,
      });
    }

    if (isSuccess) {
      // Nếu chưa cập nhật đã cọc thì cập nhật
      if (!booking.deposit_paid) {
        booking.deposit_paid = true;
        booking.deposit_paid_at = new Date();
        booking.deposit_amount = amount || booking.deposit_amount;
        booking.vnpay_transaction_no = transactionNo;
        booking.vnpay_bank_code = bankCode;
        booking.vnpay_pay_date = payDate;
        booking.vnpay_order_info = orderInfo;
        booking.payment_method = 'vnpay';
        // Tự động xác nhận đơn khi đã cọc thành công
        if (booking.status === 'pending') {
          booking.status = 'confirmed';
        }
        await booking.save();

        // Gửi thông báo đến Người đặt sân
        try {
          await notificationService.createNotification({
            recipient_id: booking.user_id._id || booking.user_id,
            sender_id: null,
            type: 'booking_status',
            title: 'Thanh toán cọc sân thành công',
            content: `Bạn đã thanh toán cọc thành công ${new Intl.NumberFormat('vi-VN').format(amount)} VNĐ cho đơn đặt sân tại ${booking.venue_id?.name || 'PlayNEX'}.`,
            link: '/my-bookings',
            data: { booking_id: booking._id, deposit_amount: amount, vnpay_transaction_no: transactionNo },
          });
        } catch (notifErr) {
          console.error('Lỗi gửi thông báo cho user sau khi cọc VNPay:', notifErr.message);
        }

        // Gửi thông báo đến Chủ sân (Owner)
        try {
          if (booking.venue_id?.owner_id) {
            await notificationService.createNotification({
              recipient_id: booking.venue_id.owner_id,
              sender_id: booking.user_id._id || booking.user_id,
              type: 'booking_new',
              title: 'Khách hàng đã đặt cọc sân qua VNPay',
              content: `Khách hàng ${booking.user_id?.name || 'Người dùng'} đã cọc ${new Intl.NumberFormat('vi-VN').format(amount)} VNĐ cho đơn đặt sân ngày ${new Date(booking.start_time).toLocaleDateString('vi-VN')}.`,
              link: '/dashboard',
              data: { booking_id: booking._id, deposit_amount: amount, vnpay_transaction_no: transactionNo },
            });
          }
        } catch (notifErr) {
          console.error('Lỗi gửi thông báo cho owner sau khi cọc VNPay:', notifErr.message);
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Thanh toán tiền cọc qua VNPay thành công',
        data: {
          ...verifyResult,
          booking,
        },
      });
    } else {
      return res.status(200).json({
        success: false,
        message: 'Giao dịch thanh toán cọc qua VNPay không thành công hoặc đã bị hủy',
        data: {
          ...verifyResult,
          booking,
        },
      });
    }
  } catch (err) {
    next(err);
  }
};

/**
 * @route   GET /api/payment/vnpay-ipn
 * @access  Public (VNPay Server Call)
 */
const handleVNPayIPN = async (req, res) => {
  try {
    const vnpParams = req.query;
    const verifyResult = vnpayService.verifyReturnUrl(vnpParams);

    if (!verifyResult.isValid) {
      return res.status(200).json({ RspCode: '97', Message: 'Checksum failed' });
    }

    const { bookingId, isSuccess, amount, transactionNo, bankCode, payDate, orderInfo } = verifyResult;
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(200).json({ RspCode: '01', Message: 'Order not found' });
    }

    if (booking.deposit_paid) {
      return res.status(200).json({ RspCode: '02', Message: 'Order already confirmed' });
    }

    if (isSuccess) {
      booking.deposit_paid = true;
      booking.deposit_paid_at = new Date();
      booking.deposit_amount = amount || booking.deposit_amount;
      booking.vnpay_transaction_no = transactionNo;
      booking.vnpay_bank_code = bankCode;
      booking.vnpay_pay_date = payDate;
      booking.vnpay_order_info = orderInfo;
      booking.payment_method = 'vnpay';
      if (booking.status === 'pending') {
        booking.status = 'confirmed';
      }
      await booking.save();

      return res.status(200).json({ RspCode: '00', Message: 'Confirm Success' });
    } else {
      return res.status(200).json({ RspCode: '00', Message: 'Payment failed acknowledged' });
    }
  } catch (err) {
    console.error('Lỗi xử lý VNPay IPN:', err);
    return res.status(200).json({ RspCode: '99', Message: 'Unknown error' });
  }
};

module.exports = {
  createVNPayPaymentUrl,
  handleVNPayReturn,
  handleVNPayIPN,
};
