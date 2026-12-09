const mongoose = require('mongoose');
const Rating = require('../models/Rating');
const Booking = require('../models/Booking');
const Venue = require('../models/Venue');
const notificationService = require('../services/notificationService');

// Người dùng tạo đánh giá — chỉ cho phép khi đã chơi xong và được chủ sân xác nhận
const createRating = async (req, res, next) => {
  try {
    const userId = req.user._id;
    let { venue_id, score, comment } = req.body;

    if (!venue_id || !score) {
      return res.status(400).json({ success: false, message: 'Thiếu venue_id hoặc score' });
    }

    // Phân giải slug sang ObjectId nếu venue_id gửi lên là slug
    if (!mongoose.Types.ObjectId.isValid(venue_id)) {
      const v = await Venue.findOne({ slug: venue_id }).select('_id owner_id').lean();
      if (v) venue_id = v._id;
    }

    const venue = await Venue.findById(venue_id);
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy cơ sở sân' });
    }

    if (venue.owner_id && venue.owner_id.toString() === userId.toString()) {
      return res.status(403).json({ success: false, message: 'Chủ sân không thể tự đánh giá sân của chính mình.' });
    }

    // BẮT BUỘC: Tìm xem người dùng có booking ở trạng thái ĐÃ CHƠI & ĐÃ THU TIỀN cho sân này không
    const eligibleBooking = await Booking.findOne({
      user_id: userId,
      venue_id,
      $or: [
        { owner_confirmed_completed: true },
        { status: 'completed' },
      ],
    });

    if (!eligibleBooking) {
      return res.status(403).json({
        success: false,
        message: 'Bạn chỉ có quyền đánh giá cơ sở sân sau khi chủ sân xác nhận bạn đã hoàn thành buổi chơi và đã thu tiền.',
      });
    }

    // Kiểm tra xem người dùng đã có đánh giá cho sân này chưa (nếu có thì cập nhật lại)
    const existingRating = await Rating.findOne({ user_id: userId, venue_id, status: { $in: ['pending', 'approved'] } });
    if (existingRating) {
      existingRating.score = score;
      existingRating.comment = comment || '';
      existingRating.booking_id = eligibleBooking._id;
      existingRating.status = 'pending'; // Gửi lại để duyệt
      await existingRating.save();
      return res.status(200).json({ success: true, data: { rating: existingRating }, message: 'Đã cập nhật đánh giá và gửi tới ban quản lý để duyệt' });
    }

    const rating = await Rating.create({
      user_id: userId,
      venue_id,
      booking_id: eligibleBooking._id,
      score,
      comment: comment || '',
    });

    // Tạo 1 notification duy nhất cho admin về đánh giá mới đang chờ duyệt
    await notificationService.createNotification({
      type: 'NEW_REVIEW',
      title: 'Đánh giá mới chờ duyệt',
      message: `Người dùng ${req.user.name} vừa đánh giá sân "${venue?.name}" (${score} sao)`,
      targetId: rating._id,
      targetUrl: `/admin/reviews/${rating._id}`,
      actorId: userId,
      actorName: req.user.name,
      metadata: {
        ratingId: rating._id,
        venueId: venue_id,
        venueName: venue?.name,
        score: score,
        userId: userId,
      },
    });

    res.status(201).json({ success: true, data: { rating }, message: 'Đánh giá đã gửi tới ban quản lý để duyệt' });
  } catch (error) {
    next(error);
  }
};

// Chủ sân phản hồi công khai đánh giá của khách hàng trên cơ sở của mình
const replyToRating = async (req, res, next) => {
  try {
    const { id } = req.params;
    const replyText = String(req.body.reply || '').trim();
    if (!replyText) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung phản hồi đánh giá.' });
    }

    const rating = await Rating.findById(id);
    if (!rating) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đánh giá.' });
    }

    const venue = await Venue.findById(rating.venue_id).select('name slug owner_id');
    if (!venue || String(venue.owner_id) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ Chủ sân trực tiếp quản lý cơ sở này mới có quyền phản hồi đánh giá.',
      });
    }

    rating.owner_reply = replyText;
    rating.owner_replied_at = new Date();
    await rating.save();

    try {
      await notificationService.createNotification({
        user_id: rating.user_id,
        type: 'OWNER_REPLY',
        title: `Chủ sân "${venue.name}" đã phản hồi đánh giá của bạn`,
        message: `Phản hồi từ chủ sân: "${replyText.length > 80 ? replyText.slice(0, 80) + '...' : replyText}"`,
        targetId: venue._id,
        targetUrl: `/venues/${venue.slug || venue._id}`,
        actorId: req.user._id,
        actorName: venue.name,
        metadata: {
          ratingId: rating._id,
          venueId: venue._id,
        },
      });
    } catch (notifErr) {
      console.error('Lỗi gửi thông báo phản hồi đánh giá:', notifErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Đã đăng phản hồi của Chủ sân thành công.',
      data: { rating },
    });
  } catch (error) {
    next(error);
  }
};

// Lấy các đánh giá đã được duyệt cho một venue (public)
const getApprovedRatingsForVenue = async (req, res, next) => {
  try {
    let venueId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(venueId)) {
      const v = await Venue.findOne({ slug: venueId }).select('_id').lean();
      if (v) venueId = v._id;
    }
    const ratings = await Rating.find({ venue_id: venueId, status: 'approved' })
      .sort({ createdAt: -1 })
      .populate('user_id', 'name avatar')
      .lean();

    res.status(200).json({ success: true, data: { ratings } });
  } catch (error) {
    next(error);
  }
};

// Admin: danh sách đánh giá pending
const getPendingRatings = async (req, res, next) => {
  try {
    const pending = await Rating.find({ status: 'pending' })
      .sort({ createdAt: -1 })
      .populate('user_id', 'name email avatar')
      .populate({ path: 'venue_id', select: 'name owner_id', populate: { path: 'owner_id', select: 'name email' } })
      .lean();
    res.status(200).json({ success: true, data: { pending } });
  } catch (error) {
    next(error);
  }
};

// Admin: list ratings, optionally filter by status
const getRatings = async (req, res, next) => {
  try {
    const status = req.query.status; // optional
    const q = {};
    if (status) q.status = status;

    const items = await Rating.find(q)
      .sort({ createdAt: -1 })
      .populate('user_id', 'name email avatar')
      .populate({ path: 'venue_id', select: 'name owner_id', populate: { path: 'owner_id', select: 'name email' } })
      .lean();

    res.status(200).json({ success: true, data: { ratings: items } });
  } catch (error) {
    next(error);
  }
};

// Admin duyệt đánh giá: approve hoặc reject
const approveRating = async (req, res, next) => {
  try {
    const ratingId = req.params.id;
    const rawAction = (req.body.action || 'approve').toLowerCase();
    const isApprove = rawAction === 'approve' || rawAction === 'approved';
    const isReject = rawAction === 'reject' || rawAction === 'rejected';

    const rating = await Rating.findById(ratingId);
    if (!rating) return res.status(404).json({ success: false, message: 'Không tìm thấy đánh giá' });

    if (isApprove) {
      const auditService = require('../services/auditService');
      rating.status = 'approved';
      await rating.save();
      await notificationService.markAdminNotificationsAsReadByTarget([rating._id]);
      await auditService.recordAuditLog({
        adminUser: req.user,
        action: 'APPROVE_RATING',
        targetType: 'rating',
        targetId: rating._id,
        summary: `Phê duyệt đánh giá ${rating.score} sao của khách hàng`,
        metadata: { score: rating.score, venueId: rating.venue_id },
      });

      // Recompute venue rating and count
      const agg = await Rating.aggregate([
        { $match: { venue_id: rating.venue_id, status: 'approved' } },
        { $group: { _id: '$venue_id', avg: { $avg: '$score' }, count: { $sum: 1 } } },
      ]);
      const stats = agg[0] || null;
      await Venue.findByIdAndUpdate(rating.venue_id, {
        rating: stats ? Number(stats.avg.toFixed(2)) : 0,
        ratingCount: stats ? stats.count : 0,
      });

      // Thông báo cho người đánh giá & chủ sân
      try {
        const venue = await Venue.findById(rating.venue_id).select('name owner_id slug');
        await notificationService.createNotification({
          user_id: rating.user_id,
          type: 'RATING_APPROVED',
          title: 'Đánh giá của bạn đã được duyệt',
          message: `Đánh giá của bạn cho sân "${venue?.name || 'sân'}" đã được phê duyệt và hiển thị công khai.`,
          targetId: rating.venue_id,
          targetUrl: `/venues/${venue?.slug || rating.venue_id}`,
          actorId: req.user?._id || null,
          actorName: 'Admin',
        });

        if (venue?.owner_id && venue.owner_id.toString() !== rating.user_id.toString()) {
          await notificationService.createNotification({
            user_id: venue.owner_id,
            type: 'NEW_REVIEW',
            title: 'Sân vừa nhận đánh giá mới',
            message: `Cơ sở sân "${venue.name}" vừa nhận được đánh giá ${rating.score} sao mới được duyệt.`,
            targetId: rating.venue_id,
            targetUrl: '/owner/reviews',
            actorId: rating.user_id,
            actorName: 'Hệ thống',
          });
        }
      } catch (e) {
        console.error('Lỗi gửi thông báo duyệt đánh giá:', e);
      }

      return res.status(200).json({ success: true, data: { rating }, message: 'Đã duyệt đánh giá thành công' });
    }

    if (isReject) {
      const auditService = require('../services/auditService');
      const { reason } = req.body;
      rating.status = 'rejected';
      await rating.save();
      await notificationService.markAdminNotificationsAsReadByTarget([rating._id]);
      await auditService.recordAuditLog({
        adminUser: req.user,
        action: 'REJECT_RATING',
        targetType: 'rating',
        targetId: rating._id,
        summary: `Từ chối / ẩn đánh giá ${rating.score} sao`,
        metadata: { score: rating.score, venueId: rating.venue_id, reason: reason || '' },
      });

      // Recompute venue rating and count sau khi ẩn/từ chối
      const agg = await Rating.aggregate([
        { $match: { venue_id: rating.venue_id, status: 'approved' } },
        { $group: { _id: '$venue_id', avg: { $avg: '$score' }, count: { $sum: 1 } } },
      ]);
      const stats = agg[0] || null;
      await Venue.findByIdAndUpdate(rating.venue_id, {
        rating: stats ? Number(stats.avg.toFixed(2)) : 0,
        ratingCount: stats ? stats.count : 0,
      });

      // Thông báo từ chối cho người đánh giá kèm lý do
      try {
        const venue = await Venue.findById(rating.venue_id).select('name slug');
        await notificationService.createNotification({
          user_id: rating.user_id,
          type: 'RATING_REJECTED',
          title: 'Đánh giá không được duyệt',
          message: `Đánh giá của bạn cho sân "${venue?.name || 'sân'}" không được phê duyệt.${reason ? ` Lý do: ${reason}` : ''}`,
          targetId: rating.venue_id,
          targetUrl: `/venues/${venue?.slug || rating.venue_id}`,
          actorId: req.user?._id || null,
          actorName: 'Admin',
          metadata: {
            reason: reason || '',
          },
        });
      } catch (e) {
        console.error('Lỗi gửi thông báo từ chối đánh giá:', e);
      }

      return res.status(200).json({ success: true, data: { rating }, message: 'Đã từ chối / ẩn đánh giá thành công' });
    }

    return res.status(400).json({ success: false, message: 'Hành động không hợp lệ' });
  } catch (error) {
    next(error);
  }
};

// Kiểm tra quyền đánh giá của user đối với 1 cơ sở sân
const checkRatingEligibility = async (req, res, next) => {
  try {
    const userId = req.user._id;
    let venueId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(venueId)) {
      const v = await Venue.findOne({ slug: venueId }).select('_id owner_id').lean();
      if (v) venueId = v._id;
    }

    const venue = await Venue.findById(venueId).select('owner_id name').lean();
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy cơ sở sân' });
    }

    if (venue.owner_id && venue.owner_id.toString() === userId.toString()) {
      return res.status(200).json({
        success: true,
        data: {
          canRate: false,
          reason: 'is_owner',
          message: 'Chủ sân không thể tự đánh giá cơ sở sân của chính mình.',
        },
      });
    }

    const eligibleBooking = await Booking.findOne({
      user_id: userId,
      venue_id: venueId,
      $or: [{ owner_confirmed_completed: true }, { status: 'completed' }],
    });

    if (!eligibleBooking) {
      return res.status(200).json({
        success: true,
        data: {
          canRate: false,
          reason: 'no_completed_booking',
          message: 'Bạn chỉ có thể đánh giá sau khi hoàn thành buổi chơi và được chủ sân xác nhận đã chơi & thu tiền.',
        },
      });
    }

    const existingRating = await Rating.findOne({
      user_id: userId,
      venue_id: venueId,
      status: { $in: ['pending', 'approved'] },
    });

    res.status(200).json({
      success: true,
      data: {
        canRate: true,
        myRating: existingRating || null,
        bookingId: eligibleBooking._id,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { createRating, replyToRating, getApprovedRatingsForVenue, getPendingRatings, getRatings, approveRating, checkRatingEligibility };
