const Friendship = require('../models/Friendship');
const Message = require('../models/Message');
const User = require('../models/User');
const Post = require('../models/Post');
const Booking = require('../models/Booking');
const Rating = require('../models/Rating');
const Venue = require('../models/Venue');
const notificationService = require('../services/notificationService');
const { buildDirectRoomId } = require('../sockets/chatSocket');
const { evaluatePlayerMembership, evaluateOwnerMembership } = require('../services/reputationService');

const id = (v) => v.toString();
const areFriends = (a, b) =>
  Friendship.exists({
    status: 'accepted',
    $or: [
      { requester_id: a, recipient_id: b },
      { requester_id: b, recipient_id: a },
    ],
  });

const getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('name avatar role createdAt');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    // 1. Nếu là tài khoản Admin: Chế độ riêng tư, không công khai thông tin chi tiết
    if (user.role === 'admin') {
      return res.json({
        success: true,
        data: {
          user: {
            _id: user._id,
            name: user.name,
            avatar: user.avatar,
            role: 'admin',
          },
          isPrivate: true,
          message: 'Tài khoản quản trị viên là tài khoản riêng tư của hệ thống. Thông tin chi tiết không công khai.',
        },
      });
    }

    // 2. Thống kê bài đăng, số lần đặt sân (loại trừ đơn POS vãng lai & gom theo lần giao dịch group_id), số đánh giá & lịch sử uy tín
    const [postCount, userBookingsRaw, ratingCount, venues] = await Promise.all([
      Post.countDocuments({ user_id: user._id }),
      Booking.find({ user_id: user._id, is_walk_in: { $ne: true } })
        .select('_id group_id status dispute_status cancelled_by')
        .lean(),
      Rating.countDocuments({ user_id: user._id, status: 'approved' }),
      user.role === 'owner'
        ? Venue.find({ owner_id: user._id, status: 'approved' })
            .select('name slug images price_per_hour rating ratingCount sports province detailed_address')
            .lean()
        : Promise.resolve([]),
    ]);

    const seenBookingGroups = new Map();
    for (const b of userBookingsRaw || []) {
      const key = b.group_id ? String(b.group_id) : String(b._id);
      if (!seenBookingGroups.has(key)) {
        seenBookingGroups.set(key, b);
      }
    }
    const distinctBookings = Array.from(seenBookingGroups.values());
    const bookingCount = distinctBookings.filter((b) => b.status !== 'cancelled').length;
    const completedBookingCount = distinctBookings.filter((b) => b.status === 'completed').length;
    const cancelledBookingCount = distinctBookings.filter(
      (b) =>
        b.status === 'cancelled' &&
        b.dispute_status !== 'refunded' &&
        !['owner', 'admin'].includes(b.cancelled_by || '')
    ).length;

    // 3. Quan hệ bạn bè (nếu người xem đang đăng nhập)
    let friendship = null;
    if (req.user && id(req.user._id) !== id(user._id)) {
      friendship = await Friendship.findOne({
        $or: [
          { requester_id: req.user._id, recipient_id: user._id },
          { requester_id: user._id, recipient_id: req.user._id },
        ],
      });
    }

    // 4. Tính toán Phân hạng Thành viên / Đối tác & Chỉ số Uy tín thực tế
    const isOwner = user.role === 'owner';
    let membershipTier;
    if (isOwner) {
      const ownerVenueIds = (venues || []).map((v) => v._id);
      const completedVenueBookings = ownerVenueIds.length
        ? await Booking.countDocuments({ venue_id: { $in: ownerVenueIds }, status: 'completed' })
        : 0;
      const ratedVenues = (venues || []).filter((v) => Number(v.ratingCount || 0) > 0);
      const avgRating = ratedVenues.length
        ? ratedVenues.reduce((sum, v) => sum + Number(v.rating || 0), 0) / ratedVenues.length
        : 0;
      membershipTier = evaluateOwnerMembership({
        approvedVenuesCount: (venues || []).length,
        completedVenueBookings,
        avgRating,
      });
    } else {
      membershipTier = evaluatePlayerMembership({
        completedBookings: completedBookingCount,
        cancelledBookings: cancelledBookingCount,
        postsCount: postCount,
        ratingsCount: ratingCount,
      });
    }

    res.json({
      success: true,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          avatar: user.avatar,
          role: user.role || 'player',
          createdAt: user.createdAt,
        },
        isPrivate: false,
        stats: {
          posts: postCount || 0,
          bookings: bookingCount || 0,
          ratings: ratingCount || 0,
        },
        membershipTier,
        venues: venues || [],
        friendship,
      },
    });
  } catch (e) {
    next(e);
  }
};

const requestFriend = async (req, res, next) => {
  try {
    if (id(req.user._id) === req.params.id) return res.status(400).json({ message: 'Không thể kết bạn với chính mình' });
    const recipient = await User.findById(req.params.id);
    if (!recipient) return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    const existing = await Friendship.findOne({
      $or: [
        { requester_id: req.user._id, recipient_id: recipient._id },
        { requester_id: recipient._id, recipient_id: req.user._id },
      ],
    });
    if (existing) {
      if (existing.status === 'rejected') {
        existing.requester_id = req.user._id;
        existing.recipient_id = recipient._id;
        existing.status = 'pending';
        await existing.save();
        return res.status(200).json({ success: true, data: { friendship: existing } });
      }
      return res.status(409).json({ message: 'Lời mời kết bạn đã tồn tại' });
    }
    const friendship = await Friendship.create({ requester_id: req.user._id, recipient_id: recipient._id });
    res.status(201).json({ success: true, data: { friendship } });
  } catch (e) {
    next(e);
  }
};

const listFriends = async (req, res, next) => {
  try {
    const rows = await Friendship.find({
      status: 'accepted',
      $or: [{ requester_id: req.user._id }, { recipient_id: req.user._id }],
    }).populate('requester_id recipient_id', 'name avatar');
    const friendIds = rows.map((r) => (id(r.requester_id._id) === id(req.user._id) ? r.recipient_id._id : r.requester_id._id));
    const unreadRows = await Message.aggregate([
      { $match: { sender_id: { $in: friendIds }, recipient_id: req.user._id, read_at: null } },
      { $group: { _id: '$sender_id', count: { $sum: 1 } } },
    ]);
    const unread = new Map(unreadRows.map((r) => [id(r._id), r.count]));
    const friends = rows.map((r) => {
      const user = id(r.requester_id._id) === id(req.user._id) ? r.recipient_id : r.requester_id;
      return { friendship_id: r._id, user, unread_count: unread.get(id(user._id)) || 0 };
    });
    const requests = await Friendship.find({ recipient_id: req.user._id, status: 'pending' }).populate('requester_id', 'name avatar');
    res.json({ success: true, data: { friends, requests } });
  } catch (e) {
    next(e);
  }
};

const reviewFriend = async (req, res, next) => {
  try {
    const friendship = await Friendship.findOne({ _id: req.params.friendshipId, recipient_id: req.user._id, status: 'pending' });
    if (!friendship) return res.status(404).json({ message: 'Không tìm thấy lời mời' });
    friendship.status = req.body.status;
    await friendship.save();
    res.json({ success: true, data: { friendship } });
  } catch (e) {
    next(e);
  }
};

const messages = async (req, res, next) => {
  try {
    if (!(await areFriends(req.user._id, req.params.userId))) return res.status(403).json({ message: 'Bạn chỉ có thể chat với bạn bè' });
    // Lấy 200 tin nhắn mới nhất rồi đảo chiều theo thứ tự thời gian tăng dần
    const recentDesc = await Message.find({
      $or: [
        { sender_id: req.user._id, recipient_id: req.params.userId },
        { sender_id: req.params.userId, recipient_id: req.user._id },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    const list = recentDesc.reverse();
    await Message.updateMany({ sender_id: req.params.userId, recipient_id: req.user._id, read_at: null }, { read_at: new Date() });
    res.json({ success: true, data: { messages: list } });
  } catch (e) {
    next(e);
  }
};

const sendMessage = async (req, res, next) => {
  try {
    if (!(await areFriends(req.user._id, req.params.userId))) return res.status(403).json({ message: 'Bạn chỉ có thể chat với bạn bè' });
    if (!req.body.content?.trim() && !req.body.image_url) return res.status(400).json({ message: 'Tin nhắn không được để trống' });
    const message = await Message.create({
      sender_id: req.user._id,
      recipient_id: req.params.userId,
      content: req.body.content || '',
      image_url: req.body.image_url || '',
    });

    // Phát tin nhắn thời gian thực qua Socket.IO đến phòng chat chung & kênh cá nhân của người nhận
    const io = notificationService.getIO();
    if (io) {
      const dmRoom = buildDirectRoomId(req.user._id, req.params.userId);
      io.to(dmRoom).emit('receive_message', message);
      io.to(`user_${req.params.userId}`).emit('new_chat_message', message);
    }

    res.status(201).json({ success: true, data: { message } });
  } catch (e) {
    next(e);
  }
};

module.exports = { getUser, requestFriend, listFriends, reviewFriend, messages, sendMessage };

