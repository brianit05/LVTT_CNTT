const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Court = require('../models/Court');
const Venue = require('../models/Venue');
const Rating = require('../models/Rating');
const User = require('../models/User');
const notificationService = require('./notificationService');
const vnpayService = require('./vnpayService');
const { BOOKING_STATUS, PAYMENT_METHODS, HTTP_STATUS } = require('../constants');

/**
 * Kiểm tra xem khoảng [start, end) có bị trùng với booking nào đang
 * "giữ chỗ" (pending/confirmed) trên cùng 1 sân hay không.
 *
 * Điều kiện 2 khoảng thời gian [A,B) và [C,D) giao nhau: A < D AND C < B.
 */
const hasOverlap = async (courtId, start, end, session) => {
  const conflict = await Booking.findOne({
    court_id: courtId,
    status: { $in: ['pending', 'confirmed'] },
    start_time: { $lt: end },
    end_time: { $gt: start },
  }).session(session || null);

  return Boolean(conflict);
};

/**
 * Lấy lịch trống/đã đặt của 1 sân trong 1 ngày cụ thể — dùng để Frontend
 * vẽ Timeline (FullCalendar.io) hiển thị khung giờ nào đã có người đặt.
 */
const getAvailability = async (courtId, dateStr) => {
  const court = await Court.findById(courtId);
  if (!court) {
    const error = new Error('Không tìm thấy sân');
    error.statusCode = 404;
    throw error;
  }

  const dayStart = new Date(`${dateStr}T00:00:00+07:00`);
  const dayEnd = new Date(`${dateStr}T23:59:59.999+07:00`);

  const bookings = await Booking.find({
    court_id: courtId,
    status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] },
    start_time: { $lte: dayEnd },
    end_time: { $gte: dayStart },
  })
    .select('start_time end_time status')
    .sort({ start_time: 1 });

  return { court, date: dateStr, bookedSlots: bookings };
};

/**
 * Tính giá cho 1 lượt đặt của 1 sân cụ thể.
 * Chia nhỏ thời gian theo từng block 30 phút hoặc 1 giờ để tính chính xác
 * khi khung giờ đặt vắt qua các khung giờ có giá khác nhau (ví dụ: giờ thường vs giờ cao điểm).
 */
const calculatePrice = (court, start, end) => {
  const startMs = start.getTime();
  const endMs = end.getTime();
  const durationHours = (endMs - startMs) / (1000 * 60 * 60);
  if (durationHours <= 0) return 0;

  // Nếu không có pricingRules đặc biệt, tính trực tiếp theo defaultPricePerHour
  if (!court.pricingRules || !court.pricingRules.length) {
    return Math.round(court.defaultPricePerHour * durationHours);
  }

  // Chia nhỏ khoảng thời gian theo từng block 30 phút (0.5 giờ)
  const stepMs = 30 * 60 * 1000;
  let total = 0;
  let currentMs = startMs;

  while (currentMs < endMs) {
    const nextMs = Math.min(currentMs + stepMs, endMs);
    const chunkHours = (nextMs - currentMs) / (1000 * 60 * 60);
    const midPointDate = new Date(currentMs + (nextMs - currentMs) / 2);
    const pricePerHour = court.getPriceForTime(midPointDate);
    total += pricePerHour * chunkHours;
    currentMs = nextMs;
  }

  return Math.round(total);
};

/**
 * Tạo booking mới với đảm bảo KHÔNG trùng lịch, kể cả khi có nhiều request
 * chạy song song (race condition) — dùng MongoDB Transaction để "khóa" thao
 * tác kiểm tra + tạo booking thành 1 đơn vị nguyên tử.
 *
 * LƯU Ý: Transaction yêu cầu MongoDB chạy dạng Replica Set (mặc định đúng
 * với MongoDB Atlas). Nếu chạy MongoDB local standalone, cần khởi tạo
 * replica set 1 node hoặc tạm thời bỏ transaction (xem README).
 */
const createBooking = async (userId, { court_id, start_time, end_time, payment_method, deposit_rate, note, count = 1, ipAddr = '127.0.0.1' }) => {
  const start = new Date(start_time);
  const end = new Date(end_time);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    const error = new Error('start_time hoặc end_time không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  if (end <= start) {
    const error = new Error('end_time phải sau start_time');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }
  if (end.getTime() - start.getTime() < 30 * 60 * 1000) {
    const error = new Error('Thời lượng đặt sân tối thiểu là 30 phút');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }
  if (start < new Date()) {
    const error = new Error('Không thể đặt sân cho khung giờ trong quá khứ');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }

  const court = await Court.findById(court_id);
  if (!court || !court.isActive) {
    const error = new Error('Sân không tồn tại hoặc đã ngừng hoạt động');
    error.statusCode = HTTP_STATUS.NOT_FOUND;
    throw error;
  }

  // Kiểm tra cơ sở tồn tại, đã được duyệt và không cho phép chủ cơ sở tự đặt sân của chính mình
  const venue = await Venue.findById(court.venue_id).select('owner_id name status');
  if (!venue) {
    const error = new Error('Không tìm thấy cơ sở của sân này');
    error.statusCode = HTTP_STATUS.NOT_FOUND;
    throw error;
  }
  if (venue.status !== 'approved') {
    const error = new Error('Cơ sở thể thao này hiện chưa được phê duyệt hoặc đang tạm ngưng nhận đặt sân');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }
  if (venue.owner_id.toString() === userId.toString()) {
    const error = new Error('Chủ sân không thể đặt sân thuộc cơ sở của chính mình');
    error.statusCode = HTTP_STATUS.FORBIDDEN;
    throw error;
  }

  // Xác định tỷ lệ cọc (mặc định 0.3 = 30%)
  let calculatedDepositRate = deposit_rate !== undefined ? Number(deposit_rate) : 0.3;
  if (calculatedDepositRate <= 0 || calculatedDepositRate > 1) calculatedDepositRate = 0.3;

  let createdBooking;
  let totalGroupPrice = 0;
  let totalDepositAmount = 0;

  const executeBookingCore = async (session = null) => {
    const sessionOpt = session ? { session } : {};

    if (!count || Number(count) <= 1) {
      // Khóa ghi mức bản ghi trên Court để chống Write Skew Anomaly dưới Snapshot Isolation
      await Court.updateOne({ _id: court_id }, { $inc: { lockVersion: 1 } }, sessionOpt);

      const overlap = await hasOverlap(court_id, start, end, session);
      if (overlap) {
        const error = new Error('Khung giờ này đã có người đặt. Vui lòng chọn khung giờ khác.');
        error.statusCode = HTTP_STATUS.CONFLICT;
        throw error;
      }

      const total_price = calculatePrice(court, start, end);
      const deposit_amount = Math.round(total_price * calculatedDepositRate);

      const created = await Booking.create(
        [
          {
            user_id: userId,
            court_id,
            venue_id: court.venue_id,
            start_time: start,
            end_time: end,
            total_price,
            deposit_rate: calculatedDepositRate,
            deposit_amount,
            payment_method: payment_method || PAYMENT_METHODS.CASH,
            note,
            status: BOOKING_STATUS.PENDING,
          },
        ],
        sessionOpt
      );
      createdBooking = created[0];
      totalGroupPrice = total_price;
      totalDepositAmount = deposit_amount;
      return;
    }

    // Đặt nhiều sân liên tiếp (group_id)
    const venueCourts = await Court.find({ venue_id: court.venue_id, isActive: true }).sort({ name: 1 }).session(session || null);
    const courtIds = venueCourts.map((c) => c._id.toString());
    const startIndex = courtIds.indexOf(court_id.toString());
    let chosenIds = [];

    const allAvailable = async (ids) => {
      const conflict = await Booking.exists({
        court_id: { $in: ids },
        status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] },
        start_time: { $lt: end },
        end_time: { $gt: start },
      }).session(session || null);
      return !conflict;
    };

    if (startIndex !== -1) {
      if (startIndex + count <= courtIds.length) {
        const candidate = courtIds.slice(startIndex, startIndex + count);
        if (await allAvailable(candidate)) chosenIds = candidate;
      }
      if (!chosenIds.length && startIndex - count + 1 >= 0) {
        const candidate = courtIds.slice(startIndex - count + 1, startIndex + 1);
        if (await allAvailable(candidate)) chosenIds = candidate;
      }
    }

    if (!chosenIds.length) {
      for (let i = 0; i + count <= courtIds.length; i += 1) {
        const candidate = courtIds.slice(i, i + count);
        if (await allAvailable(candidate)) {
          chosenIds = candidate;
          break;
        }
      }
    }

    if (!chosenIds.length) {
      const available = [];
      for (const cid of courtIds) {
        if (await hasOverlap(cid, start, end, session)) continue;
        available.push(cid);
        if (available.length === count) break;
      }
      chosenIds = available;
    }

    if (!chosenIds.length || chosenIds.length < count) {
      const error = new Error('Không tìm đủ sân trống cho số lượng yêu cầu. Vui lòng chọn khung giờ khác hoặc giảm số lượng.');
      error.statusCode = HTTP_STATUS.CONFLICT;
      throw error;
    }

    // Khóa ghi tất cả các sân được chọn trong Transaction để chống Write Skew
    await Court.updateMany({ _id: { $in: chosenIds } }, { $inc: { lockVersion: 1 } }, sessionOpt);
    if (!(await allAvailable(chosenIds))) {
      const error = new Error('Một trong các sân vừa có người đặt. Vui lòng thử lại.');
      error.statusCode = HTTP_STATUS.CONFLICT;
      throw error;
    }

    const groupId = new mongoose.Types.ObjectId();
    totalGroupPrice = 0;
    totalDepositAmount = 0;

    const docsToInsert = chosenIds.map((cid) => {
      const courtDoc = venueCourts.find((c) => c._id.toString() === cid);
      const price = calculatePrice(courtDoc, start, end);
      const depAmount = Math.round(price * calculatedDepositRate);
      totalGroupPrice += price;
      totalDepositAmount += depAmount;
      return {
        user_id: userId,
        court_id: cid,
        venue_id: court.venue_id,
        start_time: start,
        end_time: end,
        total_price: price,
        deposit_rate: calculatedDepositRate,
        deposit_amount: depAmount,
        payment_method: payment_method || PAYMENT_METHODS.CASH,
        note,
        status: BOOKING_STATUS.PENDING,
        group_id: groupId,
      };
    });

    const created = await Booking.insertMany(docsToInsert, sessionOpt);
    createdBooking = created[0];
  };

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await executeBookingCore(session);
    });
  } catch (txErr) {
    const isStandaloneMongo =
      txErr?.code === 20 ||
      String(txErr?.message || '').includes('Transaction numbers are only allowed on a replica set');
    if (isStandaloneMongo) {
      await executeBookingCore(null);
    } else {
      throw txErr;
    }
  } finally {
    await session.endSession();
  }

  // Tự động tạo thông báo chuẩn Schema gửi cho Chủ sân (Owner)
  try {
    const customer = await User.findById(userId).select('name').lean();
    if (venue && venue.owner_id) {
      await notificationService.createNotification({
        user_id: venue.owner_id,
        type: 'BOOKING_CREATED',
        title: 'Khách hàng đặt sân mới',
        message: `Khách hàng ${customer?.name || 'Người chơi'} vừa tạo đơn đặt sân mới tại ${venue.name}.`,
        targetId: createdBooking._id,
        targetUrl: '/dashboard',
        actorId: userId,
        actorName: customer?.name || 'Người chơi',
        metadata: {
          bookingId: createdBooking._id,
          venueId: venue._id,
          count: Number(count) || 1,
        },
      });
    }
  } catch (err) {
    console.error('Lỗi tạo thông báo đặt sân:', err.message);
  }

  const resultBooking = createdBooking.toObject ? createdBooking.toObject() : { ...createdBooking };
  resultBooking.total_group_price = totalGroupPrice;
  resultBooking.total_deposit_amount = totalDepositAmount;

  // Nếu chọn VNPay thì sinh paymentUrl trên tổng tiền cọc của toàn bộ đơn/nhóm sân
  if (payment_method === PAYMENT_METHODS.VNPAY) {
    const amount = totalDepositAmount || resultBooking.deposit_amount || Math.round(resultBooking.total_price * calculatedDepositRate);
    const { paymentUrl, txnRef } = vnpayService.createPaymentUrl({
      bookingId: resultBooking._id.toString(),
      amount,
      orderInfo: `Coc tien san PlayNEX - Don #${resultBooking._id.toString().slice(-6)}`,
      ipAddr,
    });
    resultBooking.paymentUrl = paymentUrl;
    resultBooking.txnRef = txnRef;
  }

  return resultBooking;
};

const getBookingsByUser = async (userId) => {
  const now = new Date();

  // Tự động hoàn tất các đơn đã xác nhận, đã qua giờ kết thúc VÀ đã thanh toán / được chủ sân xác nhận (Batch update tránh N+1)
  await Booking.updateMany(
    {
      user_id: userId,
      status: BOOKING_STATUS.CONFIRMED,
      end_time: { $lt: now },
      $or: [{ paid: true }, { owner_confirmed_completed: true }],
    },
    { $set: { status: BOOKING_STATUS.COMPLETED } }
  );

  const raw = await Booking.find({ user_id: userId })
    .populate('court_id', 'name')
    .populate('venue_id', 'name province')
    .sort({ start_time: -1 })
    .lean();

  const groups = {};
  for (const b of raw) {
    const key = b.group_id ? String(b.group_id) : String(b._id);
    if (!groups[key]) {
      groups[key] = {
        _id: key,
        group_id: b.group_id || null,
        venue: b.venue_id || null,
        start_time: b.start_time,
        end_time: b.end_time,
        status: b.status,
        payment_method: b.payment_method,
        paid: Boolean(b.paid),
        deposit_paid: Boolean(b.deposit_paid),
        deposit_rate: b.deposit_rate || 0,
        deposit_amount: 0,
        total_price: 0,
        courts: [],
        bookings: [],
      };
    }
    groups[key].courts.push({ _id: b.court_id?._id || b.court_id, name: b.court_id?.name || '' });
    groups[key].bookings.push({
      _id: b._id,
      court_id: b.court_id?._id || b.court_id,
      court_name: b.court_id?.name || '',
      price: Number(b.total_price) || 0,
      deposit_amount: Number(b.deposit_amount) || 0,
      deposit_paid: Boolean(b.deposit_paid),
      status: b.status,
      cancel_reason: b.cancel_reason || '',
      owner_confirmed_completed: b.owner_confirmed_completed || false,
    });
    if (groups[key].status !== b.status) {
      const order = { pending: 1, confirmed: 2, completed: 3, cancelled: 4 };
      const currentRank = order[groups[key].status] ?? 99;
      const newRank = order[b.status] ?? 99;
      if (newRank < currentRank) {
        groups[key].status = b.status;
      }
    }
    groups[key].total_price += Number(b.total_price) || 0;
    groups[key].deposit_amount += Number(b.deposit_amount) || 0;
    if (b.deposit_paid) groups[key].deposit_paid = true;
    if (b.paid) groups[key].paid = true;
  }

  const arr = Object.values(groups).sort((a, b) => new Date(b.start_time) - new Date(a.start_time));

  // Batch kiểm tra các sân đã đánh giá (tránh N+1 query trong vòng lặp)
  const playedVenueIds = [
    ...new Set(
      arr
        .filter((g) => g.venue?._id && (g.status === BOOKING_STATUS.COMPLETED || g.bookings.some((b) => b.owner_confirmed_completed || b.status === BOOKING_STATUS.COMPLETED)))
        .map((g) => String(g.venue._id))
    ),
  ];

  const existingRatings = playedVenueIds.length
    ? await Rating.find({
        user_id: userId,
        venue_id: { $in: playedVenueIds },
        status: { $in: ['pending', 'approved'] },
      })
        .select('venue_id')
        .lean()
    : [];

  const ratedVenueSet = new Set(existingRatings.map((r) => String(r.venue_id)));

  for (const g of arr) {
    const isPlayed =
      g.status === BOOKING_STATUS.COMPLETED ||
      (Array.isArray(g.bookings) && g.bookings.some((b) => b.owner_confirmed_completed || b.status === BOOKING_STATUS.COMPLETED));

    g.canRate = Boolean(isPlayed && g.venue?._id && !ratedVenueSet.has(String(g.venue._id)));
  }

  return arr;
};

const getBookingsByVenue = async (venueId, { status } = {}) => {
  const query = { venue_id: venueId };
  if (status) query.status = status;
  // Include avatar so frontend can show user picture in owner dashboard
  return Booking.find(query)
    .populate('user_id', 'name email phone avatar')
    .populate('court_id', 'name')
    .sort({ start_time: -1 });
};

const getBookingById = async (id) => {
  const booking = await Booking.findById(id);
  if (!booking) {
    const error = new Error('Không tìm thấy đơn đặt sân');
    error.statusCode = 404;
    throw error;
  }
  return booking;
};

/**
 * Người đặt tự hủy đơn của mình (chỉ khi đơn còn ở trạng thái pending/confirmed).
 * Nếu đơn thuộc nhóm đặt nhiều sân (group_id), hủy toàn bộ các sân trong nhóm đó.
 */
const cancelBookingByUser = async (bookingId, userId, reason) => {
  const booking = await getBookingById(bookingId);

  if (booking.user_id.toString() !== userId.toString()) {
    const error = new Error('Bạn không có quyền hủy đơn này');
    error.statusCode = 403;
    throw error;
  }
  if (!['pending', 'confirmed'].includes(booking.status)) {
    const error = new Error('Không thể hủy đơn ở trạng thái hiện tại');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }
  if (new Date(booking.start_time) <= new Date()) {
    const error = new Error('Không thể hủy đơn khi khung giờ chơi đã bắt đầu hoặc đã qua');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }

  if (booking.group_id) {
    await Booking.updateMany(
      { group_id: booking.group_id, user_id: userId, status: { $in: ['pending', 'confirmed'] } },
      { status: 'cancelled', cancel_reason: reason || '' }
    );
    booking.status = 'cancelled';
    if (reason) booking.cancel_reason = reason;
  } else {
    booking.status = 'cancelled';
    if (reason) booking.cancel_reason = reason;
    await booking.save();
  }

  // Thông báo tới Chủ sân khi Khách hàng hủy đơn
  try {
    const venue = await Venue.findById(booking.venue_id).select('owner_id name');
    const customer = await User.findById(userId).select('name');
    if (venue && venue.owner_id) {
      await notificationService.createNotification({
        user_id: venue.owner_id,
        type: 'BOOKING_CANCELLED',
        title: 'Khách hàng hủy đơn đặt sân',
        message: `Khách hàng ${customer?.name || 'Khách'} vừa hủy đơn đặt sân tại ${venue.name}.${reason ? ` Lý do: ${reason}` : ''}`,
        targetId: booking._id,
        targetUrl: '/dashboard',
        actorId: userId,
        actorName: customer?.name || 'Khách hàng',
      });
    }
  } catch (err) {
    console.error('Lỗi gửi thông báo hủy đơn:', err);
  }

  return booking;
};

/**
 * Owner/Admin cập nhật trạng thái đơn: xác nhận, đánh dấu hoàn thành,
 * hủy đơn, hoặc đánh dấu đã thanh toán.
 * Đồng bộ toàn bộ các sân trong nhóm nếu đơn có group_id.
 */
const updateBookingStatusByOwner = async (bookingId, { status, paid, reason, cancel_reason }) => {
  const booking = await getBookingById(bookingId);

  const finalReason = reason || cancel_reason || '';
  const updateFields = {};
  if (status) {
    const validStatuses = ['pending', 'confirmed', 'cancelled', 'completed'];
    if (!validStatuses.includes(status)) {
      const error = new Error(`status phải là một trong: ${validStatuses.join(', ')}`);
      error.statusCode = 400;
      throw error;
    }
    updateFields.status = status;
    if (status === 'cancelled' && finalReason) {
      updateFields.cancel_reason = finalReason;
    }
  }
  if (paid !== undefined) {
    updateFields.paid = Boolean(paid);
  }

  if (booking.group_id) {
    await Booking.updateMany({ group_id: booking.group_id }, updateFields);
    Object.assign(booking, updateFields);
  } else {
    Object.assign(booking, updateFields);
    await booking.save();
  }

  // Thông báo tới Người chơi khi Chủ sân cập nhật trạng thái đơn
  try {
    const venue = await Venue.findById(booking.venue_id).select('name');
    const statusMap = {
      confirmed: 'đã được xác nhận',
      cancelled: 'đã bị hủy bởi chủ sân',
      completed: 'đã hoàn tất',
      pending: 'được chuyển về chờ xác nhận',
    };
    if (booking.user_id && status) {
      let notifMessage = `Đơn đặt sân của bạn tại ${venue?.name || 'sân'} ${statusMap[status] || status}`;
      if (status === 'cancelled' && (booking.cancel_reason || finalReason)) {
        notifMessage += `. Lý do: ${booking.cancel_reason || finalReason}`;
      }

      await notificationService.createNotification({
        user_id: booking.user_id,
        type: status === 'confirmed' ? 'BOOKING_CONFIRMED' : status === 'cancelled' ? 'BOOKING_CANCELLED' : 'BOOKING_COMPLETED',
        title: status === 'cancelled' ? 'Đơn đặt sân bị hủy' : 'Cập nhật trạng thái đặt sân',
        message: notifMessage,
        targetId: booking._id,
        targetUrl: '/my-bookings',
        actorId: booking.venue_id,
        actorName: venue?.name || 'Chủ sân',
        metadata: {
          bookingId: booking._id,
          status,
          reason: booking.cancel_reason || finalReason || '',
        },
      });
    }
  } catch (err) {
    console.error('Lỗi gửi thông báo cập nhật đơn:', err);
    return booking;
  }

  return booking;
};

/**
 * Chủ sân xác nhận khách đã chơi xong và đã thu tiền
 * Đồng bộ cho tất cả các sân trong group_id nếu là đơn đặt nhiều sân
 */
const ownerConfirmPlayed = async (bookingId, ownerId) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    const error = new Error('Không tìm thấy đơn đặt sân');
    error.statusCode = 404;
    throw error;
  }

  const venue = await Venue.findById(booking.venue_id);
  if (!venue || venue.owner_id.toString() !== ownerId.toString()) {
    const error = new Error('Bạn không có quyền xác nhận đơn này');
    error.statusCode = 403;
    throw error;
  }

  // RÀNG BUỘC THỜI GIAN: Chỉ có thể xác nhận sau khi giờ bắt đầu buổi chơi ít nhất 30 phút
  const startTimeMs = new Date(booking.start_time).getTime();
  const allowedTimeMs = startTimeMs + 30 * 60 * 1000;
  const nowMs = Date.now();

  if (nowMs < allowedTimeMs) {
    const remainingMs = allowedTimeMs - nowMs;
    const remainingMins = Math.ceil(remainingMs / (60 * 1000));
    const error = new Error(`Chỉ có thể xác nhận sau khi giờ đặt sân bắt đầu ít nhất 30 phút (còn khoảng ${remainingMins} phút).`);
    error.statusCode = 400;
    throw error;
  }

  if (booking.group_id) {
    const groupBookings = await Booking.find({ group_id: booking.group_id });
    for (const b of groupBookings) {
      b.owner_confirmed_completed = true;
      b.paid = true;
      b.commission_amount = Math.round(Number(b.total_price || 0) * 0.05);
      if (b.commission_paid_to_system) {
        b.status = 'completed';
      }
      await b.save();
    }
  } else {
    booking.owner_confirmed_completed = true;
    booking.paid = true;
    booking.commission_amount = Math.round(Number(booking.total_price || 0) * 0.05);
    if (booking.commission_paid_to_system) {
      booking.status = 'completed';
    }
    await booking.save();
  }

  // Thông báo tới Người chơi khi Chủ sân xác nhận khách đã chơi & thu tiền
  try {
    if (booking.user_id) {
      await notificationService.createNotification({
        user_id: booking.user_id,
        type: 'BOOKING_COMPLETED',
        title: 'Hoàn tất buổi chơi',
        message: `Chủ sân "${venue.name}" đã xác nhận bạn hoàn thành buổi chơi và đã thu tiền. Hãy để lại đánh giá cho sân nhé!`,
        targetId: booking._id,
        targetUrl: '/my-bookings',
        actorId: venue.owner_id,
        actorName: venue.name,
        metadata: {
          bookingId: booking._id,
          venueId: venue._id,
          venueName: venue.name,
        },
      });
    }
  } catch (e) {
    console.error('Lỗi gửi thông báo hoàn tất buổi chơi:', e);
  }

  return booking;
};

/**
 * Chủ sân thanh toán phí hoa hồng 5% cho hệ thống PlayNEX
 * Khi thanh toán thành công -> Tự động chuyển đơn thành 'completed'
 */
const settleCommissionToSystem = async (ownerId, { venueId, bookingIds } = {}) => {
  // Lấy tất cả các sân của owner
  const venues = await Venue.find({ owner_id: ownerId }).select('_id').lean();
  const venueIds = venues.map((v) => v._id);

  if (!venueIds.length) {
    return { settledCount: 0, totalCommission: 0, message: 'Không tìm thấy cơ sở sân nào.' };
  }

  // Bảo mật chống IDOR: Kiểm tra venueId truyền lên bắt buộc phải thuộc quyền sở hữu của ownerId
  if (venueId) {
    const ownsVenue = venueIds.some((id) => id.toString() === venueId.toString());
    if (!ownsVenue) {
      const error = new Error('Bạn không có quyền đối soát hoa hồng cho cơ sở sân này');
      error.statusCode = HTTP_STATUS.FORBIDDEN;
      throw error;
    }
  }

  const query = {
    venue_id: venueId ? venueId : { $in: venueIds },
    status: { $in: [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.COMPLETED] },
    commission_paid_to_system: { $ne: true },
  };

  if (Array.isArray(bookingIds) && bookingIds.length) {
    query._id = { $in: bookingIds };
  }

  const bookingsToSettle = await Booking.find(query);
  if (!bookingsToSettle.length) {
    return { settledCount: 0, totalCommission: 0, message: 'Không có đơn nào cần thanh toán hoa hồng.' };
  }

  let totalCommission = 0;
  const now = new Date();

  const bulkOps = bookingsToSettle.map((b) => {
    const commission = Math.round(Number(b.total_price || 0) * 0.05);
    totalCommission += commission;
    return {
      updateOne: {
        filter: { _id: b._id },
        update: {
          $set: {
            commission_amount: commission,
            commission_paid_to_system: true,
            commission_paid_at: now,
            owner_confirmed_completed: true,
            paid: true,
            status: BOOKING_STATUS.COMPLETED,
          },
        },
      },
    };
  });

  if (bulkOps.length > 0) {
    await Booking.bulkWrite(bulkOps);
  }

  // Tạo thông báo gửi đến Admin: Đã nhận hoa hồng từ sân ... tỉnh ...
  try {
    const owner = await User.findById(ownerId).select('name email');
    const involvedVenues = await Venue.find({ _id: { $in: venueIds } }).select('name province city region');
    const venueDescriptions = involvedVenues.map((v) => `${v.name} (Tỉnh/Thành: ${v.province || v.city || 'Chưa cập nhật'})`).join(', ');

    const formattedCommission = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalCommission);

    await notificationService.createNotification({
      user_id: null, // Gửi cho toàn bộ Admin
      type: 'COMMISSION_RECEIVED',
      title: 'Đã nhận thanh toán hoa hồng từ cơ sở sân',
      message: `Đã nhận ${formattedCommission} hoa hồng (5%) từ ${venueDescriptions} do chủ sân ${owner?.name || 'Chủ sân'} thanh toán qua VNPay QR.`,
      targetId: ownerId,
      targetUrl: '/admin?section=bookings',
      actorId: ownerId,
      actorName: owner?.name || 'Chủ sân',
      metadata: {
        totalCommission,
        venueCount: involvedVenues.length,
        bookingsCount: bookingsToSettle.length,
      },
    });
  } catch (err) {
    console.error('Lỗi tạo thông báo hoa hồng cho admin:', err);
  }

  return {
    settledCount: bookingsToSettle.length,
    totalCommission,
    message: `Đã thanh toán thành công hoa hồng 5% (${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalCommission)}) cho ${bookingsToSettle.length} đơn đặt sân qua VNPay QR. Trạng thái các đơn đã tự động chuyển sang Hoàn tất.`,
  };
};

/**
 * Báo cáo doanh thu và hoa hồng tất cả các sân của chủ sân
 */
const getOwnerRevenueReport = async (ownerId) => {
  const venues = await Venue.find({ owner_id: ownerId }).lean();
  if (!venues.length) {
    return {
      venuesReport: [],
      totals: {
        grossRevenue: 0,
        totalBookings: 0,
        completedBookings: 0,
        unsettledCommission: 0,
        settledCommission: 0,
        netRevenue: 0,
      },
    };
  }

  const venueIds = venues.map((v) => v._id);
  const allBookings = await Booking.find({
    venue_id: { $in: venueIds },
    status: { $ne: 'cancelled' },
  }).lean();

  const venuesReport = venues.map((venue) => {
    const vBookings = allBookings.filter((b) => b.venue_id.toString() === venue._id.toString());
    const grossRevenue = vBookings.reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    const completedBookings = vBookings.filter((b) => b.status === 'completed').length;
    
    // Các đơn chưa thanh toán hoa hồng cho sàn
    const unsettledBookings = vBookings.filter((b) => !b.commission_paid_to_system && ['confirmed', 'completed'].includes(b.status));
    const unsettledCommission = unsettledBookings.reduce((sum, b) => sum + Math.round(Number(b.total_price || 0) * 0.05), 0);
    
    // Các đơn đã thanh toán hoa hồng cho sàn
    const settledBookings = vBookings.filter((b) => b.commission_paid_to_system);
    const settledCommission = settledBookings.reduce((sum, b) => sum + (b.commission_amount || Math.round(Number(b.total_price || 0) * 0.05)), 0);

    const netRevenue = grossRevenue - (unsettledCommission + settledCommission);

    return {
      _id: venue._id,
      name: venue.name,
      province: venue.province || venue.city || '—',
      region: venue.region || '—',
      totalBookings: vBookings.length,
      completedBookings,
      grossRevenue,
      unsettledCommission,
      settledCommission,
      unsettledCount: unsettledBookings.length,
      netRevenue,
    };
  });

  const totals = venuesReport.reduce(
    (acc, item) => ({
      grossRevenue: acc.grossRevenue + item.grossRevenue,
      totalBookings: acc.totalBookings + item.totalBookings,
      completedBookings: acc.completedBookings + item.completedBookings,
      unsettledCommission: acc.unsettledCommission + item.unsettledCommission,
      settledCommission: acc.settledCommission + item.settledCommission,
      netRevenue: acc.netRevenue + item.netRevenue,
    }),
    { grossRevenue: 0, totalBookings: 0, completedBookings: 0, unsettledCommission: 0, settledCommission: 0, netRevenue: 0 }
  );

  return {
    venuesReport,
    totals,
  };
};

module.exports = {
  hasOverlap,
  calculatePrice,
  getAvailability,
  createBooking,
  getBookingsByUser,
  getBookingsByVenue,
  getBookingById,
  cancelBookingByUser,
  updateBookingStatusByOwner,
  ownerConfirmPlayed,
  settleCommissionToSystem,
  getOwnerRevenueReport,
};
