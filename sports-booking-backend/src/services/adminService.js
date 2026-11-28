const os = require('os');
const mongoose = require('mongoose');
const User = require('../models/User');
const Profile = require('../models/Profile');
const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const Court = require('../models/Court');
const OwnerRequest = require('../models/OwnerRequest');
const Comment = require('../models/Comment');
const Post = require('../models/Post');
const notificationService = require('./notificationService');

const PLATFORM_COMMISSION_RATE = 0.05;
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getTimeAgo = (date) => {
  if (!date) return 'recently';
  const diffMinutes = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 60000));

  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  return `${diffWeeks}w ago`;
};

const buildRevenueSeries = (bookings, rangeName, now = new Date()) => {
  const bucketMap = new Map();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (rangeName === '7d') {
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      bucketMap.set(key, { label: `${String(date.getDate()).padStart(2, '0')}`, value: 0 });
    }

    bookings.forEach((booking) => {
      const date = new Date(booking.createdAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      if (bucketMap.has(key)) {
        const current = bucketMap.get(key);
        current.value += Number(booking.total_price || 0) * PLATFORM_COMMISSION_RATE;
      }
    });

    return Array.from(bucketMap.values()).map((item) => ({ ...item, value: Number(item.value.toFixed(0)) }));
  }

  if (rangeName === '30d') {
    const weekCount = 4;
    for (let index = 0; index < weekCount; index += 1) {
      const startOfWeek = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (weekCount - index - 1) * 7);
      const endOfWeek = new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() + 6);
      const key = `W${index + 1}`;
      bucketMap.set(key, {
        label: `Tuần ${index + 1}`,
        value: 0,
        from: startOfWeek,
        to: endOfWeek,
      });
    }

    bookings.forEach((booking) => {
      const date = new Date(booking.createdAt);
      const value = Number(booking.total_price || 0) * PLATFORM_COMMISSION_RATE;
      for (const [key, bucket] of bucketMap.entries()) {
        if (date >= bucket.from && date <= bucket.to) {
          bucket.value += value;
          break;
        }
      }
    });

    return Array.from(bucketMap.values()).map((item) => ({ label: item.label, value: Number(item.value.toFixed(0)) }));
  }

  if (rangeName === '90d') {
    for (let monthIndex = 2; monthIndex >= 0; monthIndex -= 1) {
      const date = new Date(today.getFullYear(), today.getMonth() - monthIndex, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      bucketMap.set(key, { label: `Tháng ${date.getMonth() + 1}`, value: 0 });
    }

    bookings.forEach((booking) => {
      const date = new Date(booking.createdAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (bucketMap.has(key)) {
        const current = bucketMap.get(key);
        current.value += Number(booking.total_price || 0) * PLATFORM_COMMISSION_RATE;
      }
    });

    return Array.from(bucketMap.values()).map((item) => ({ label: item.label, value: Number(item.value.toFixed(0)) }));
  }

  for (let monthIndex = 11; monthIndex >= 0; monthIndex -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth() - monthIndex, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    bucketMap.set(key, { label: `T${date.getMonth() + 1}`, value: 0 });
  }

  bookings.forEach((booking) => {
    const date = new Date(booking.createdAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (bucketMap.has(key)) {
      const current = bucketMap.get(key);
      current.value += Number(booking.total_price || 0) * PLATFORM_COMMISSION_RATE;
    }
  });

  return Array.from(bucketMap.values()).map((item) => ({ label: item.label, value: Number(item.value.toFixed(0)) }));
};

const buildBookingWeekSeries = (bookings, now = new Date()) => {
  const dayMap = new Map();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);

  for (let offset = 0; offset <= 6; offset += 1) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const dayLabel = date.getDay() === 0 ? 'CN' : `T${date.getDay() + 1}`;
    dayMap.set(key, { label: dayLabel, count: 0, fullLabel: date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) });
  }

  bookings.forEach((booking) => {
    const date = new Date(booking.createdAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    if (dayMap.has(key)) {
      const current = dayMap.get(key);
      current.count += 1;
    }
  });

  return Array.from(dayMap.values());
};

const getDashboardData = async () => {
  const now = new Date();
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const twoMonthsAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    totalOwners,
    totalVenues,
    pendingRequests,
    totalBookings,
    newBookingsThisMonth,
    totalGrossRevenueThisMonth,
    totalCompletedBookings,
    newUsersThisMonth,
    newOwnersThisMonth,
    newVenuesThisMonth,
    recentUsers,
    pendingOwnerRequests,
    recentVenues,
    recentBookings,
    venues,
    revenueBookings,
    topVenues,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'owner' }),
    Venue.countDocuments({ status: 'approved' }),
    OwnerRequest.countDocuments({ status: 'pending' }),
    Booking.countDocuments(),
    Booking.countDocuments({ createdAt: { $gte: monthAgo } }),
    // Tổng giá trị giao dịch GMV tháng này
    Booking.aggregate([
      { $match: { createdAt: { $gte: monthAgo }, status: { $in: ['confirmed', 'completed'] } } },
      { $group: { _id: null, total: { $sum: '$total_price' } } },
    ]).then(([result]) => result?.total || 0),
    Booking.countDocuments({ status: 'completed' }),
    User.countDocuments({ createdAt: { $gte: monthAgo } }),
    User.countDocuments({ role: 'owner', createdAt: { $gte: monthAgo } }),
    Venue.countDocuments({ status: 'approved', createdAt: { $gte: monthAgo } }),
    User.find().sort({ createdAt: -1 }).limit(5).select('name email role createdAt avatar').lean(),
    OwnerRequest.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(5).populate('user_id', 'name email').lean(),
    Venue.find({ status: 'approved' }).sort({ createdAt: -1 }).limit(5).populate('owner_id', 'name email').select('name owner_id status createdAt rating').lean(),
    Booking.find().sort({ createdAt: -1 }).limit(5).populate('user_id', 'name email').populate('venue_id', 'name').lean(),
    Venue.find({ status: 'approved' }).select('_id name sports region province').lean(),
    Booking.find({
      createdAt: { $gte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000) },
      status: { $in: ['confirmed', 'completed'] },
    }).select('createdAt total_price venue_id').populate('venue_id', '_id name region province').lean(),
    Booking.aggregate([
      { $match: { status: { $in: ['confirmed', 'completed'] } } },
      { $group: { _id: '$venue_id', bookings: { $sum: 1 }, revenue: { $sum: '$total_price' } } },
      { $sort: { bookings: -1, revenue: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'venues',
          localField: '_id',
          foreignField: '_id',
          as: 'venue',
        },
      },
      { $unwind: '$venue' },
      {
        $project: {
          _id: 1,
          name: '$venue.name',
          price_per_hour: '$venue.price_per_hour',
          bookings: 1,
          revenue: { $multiply: ['$revenue', PLATFORM_COMMISSION_RATE] },
          grossRevenue: '$revenue',
          image: { $ifNull: [{ $arrayElemAt: ['$venue.images', 0] }, ''] },
        },
      },
    ]),
  ]);

  const totalPlatformRevenueThisMonth = totalGrossRevenueThisMonth * PLATFORM_COMMISSION_RATE;
  const completionRate = totalBookings > 0 ? Math.round((totalCompletedBookings / totalBookings) * 100) : 100;

  const previousUsers = await User.countDocuments({ createdAt: { $gte: twoMonthsAgo, $lt: monthAgo } });
  const previousOwners = await User.countDocuments({ role: 'owner', createdAt: { $gte: twoMonthsAgo, $lt: monthAgo } });
  const previousVenues = await Venue.countDocuments({ status: 'approved', createdAt: { $gte: twoMonthsAgo, $lt: monthAgo } });
  const previousBookings = await Booking.countDocuments({ createdAt: { $gte: twoMonthsAgo, $lt: monthAgo } });

  const usersChange = previousUsers === 0 ? 0 : Number((((newUsersThisMonth - previousUsers) / previousUsers) * 100).toFixed(1));
  const ownersChange = previousOwners === 0 ? 0 : Number((((newOwnersThisMonth - previousOwners) / previousOwners) * 100).toFixed(1));
  const venuesChange = previousVenues === 0 ? 0 : Number((((newVenuesThisMonth - previousVenues) / previousVenues) * 100).toFixed(1));
  const bookingsChange = previousBookings === 0 ? 0 : Number((((newBookingsThisMonth - previousBookings) / previousBookings) * 100).toFixed(1));

  const sportMap = {};
  const normalizeSport = (raw) => {
    const s = String(raw || '').trim();
    const lower = s.toLowerCase();
    if (lower.includes('bóng đá') || lower.includes('football') || lower.includes('futsal')) return 'Bóng đá';
    if (lower.includes('cầu lông') || lower.includes('badminton')) return 'Cầu lông';
    if (lower.includes('pickleball')) return 'Pickleball';
    if (lower.includes('tennis') || lower.includes('quần vợt')) return 'Tennis';
    if (lower.includes('bóng rổ') || lower.includes('basketball')) return 'Bóng rổ';
    if (lower.includes('bóng chuyền') || lower.includes('volleyball')) return 'Bóng chuyền';
    if (lower.includes('bóng bàn') || lower.includes('table tennis') || lower.includes('ping pong')) return 'Bóng bàn';
    if (lower.includes('bơi') || lower.includes('swimming')) return 'Bơi lội';
    if (lower.includes('bida') || lower.includes('billiard') || lower.includes('bi-a')) return 'Billiards / Bida';
    if (lower.includes('gym') || lower.includes('fitness') || lower.includes('thể hình')) return 'Gym / Thể hình';
    if (lower.includes('yoga') || lower.includes('pilates')) return 'Yoga / Pilates';
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Thể thao khác';
  };

  const SPORT_COLORS = {
    'Bóng đá': '#c1ff2e',
    'Cầu lông': '#38bdf8',
    'Pickleball': '#f59e0b',
    'Tennis': '#ec4899',
    'Bóng rổ': '#a855f7',
    'Bóng chuyền': '#10b981',
    'Bóng bàn': '#f43f5e',
    'Bơi lội': '#06b6d4',
    'Billiards / Bida': '#6366f1',
    'Gym / Thể hình': '#84cc16',
    'Yoga / Pilates': '#d946ef',
  };
  const FALLBACK_PALETTE = ['#c1ff2e', '#38bdf8', '#f59e0b', '#ec4899', '#a855f7', '#10b981', '#f43f5e', '#06b6d4', '#6366f1', '#84cc16', '#d946ef'];

  venues.forEach((venue) => {
    const sports = Array.isArray(venue.sports) && venue.sports.length ? venue.sports : ['Bóng đá'];
    sports.forEach((sport) => {
      const name = normalizeSport(sport);
      sportMap[name] = (sportMap[name] || 0) + 1;
    });
  });

  const totalSports = Object.values(sportMap).reduce((a, b) => a + b, 0) || 1;
  const distribution = Object.entries(sportMap)
    .map(([label, count], idx) => ({
      label,
      count,
      value: Math.round((count / totalSports) * 100) || 0,
      color: SPORT_COLORS[label] || FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length],
    }))
    .sort((a, b) => b.count - a.count);

  const latestUser = recentUsers[0];
  const latestVenue = recentVenues[0];
  const latestBooking = recentBookings[0];
  const pendingRequest = pendingOwnerRequests[0];

  const revenueSeries = {
    '7d': buildRevenueSeries(revenueBookings, '7d', now),
    '30d': buildRevenueSeries(revenueBookings, '30d', now),
    '90d': buildRevenueSeries(revenueBookings, '90d', now),
    '1y': buildRevenueSeries(revenueBookings, '1y', now),
  };

  const bookingWeek = buildBookingWeekSeries(revenueBookings, now);
  const peakBookingDay = bookingWeek.reduce((peak, day) => (Number(day.count) > Number(peak?.count || 0) ? day : peak), bookingWeek[0] || { label: '—', count: 0 });

  const recentActivities = [
    {
      title: 'Người dùng mới',
      detail: latestUser ? `${latestUser.name || 'Người dùng mới'} đăng ký qua ${latestUser.email || 'email không rõ'}` : 'Chưa có người dùng mới gần đây',
      time: latestUser ? getTimeAgo(latestUser.createdAt) : 'n/a',
      type: 'user',
    },
    {
      title: 'Sân được duyệt',
      detail: latestVenue ? `${latestVenue.name} đã lên hoạt động và có thể nhận đặt sân.` : 'Chưa có sân mới được duyệt',
      time: latestVenue ? getTimeAgo(latestVenue.createdAt) : 'n/a',
      type: 'success',
    },
    {
      title: 'Giao dịch mới',
      detail: latestBooking ? `Đơn đặt sân của ${latestBooking.user_id?.name || 'khách hàng'} đạt ${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(latestBooking.total_price || 0))}` : 'Chưa có booking mới',
      time: latestBooking ? getTimeAgo(latestBooking.createdAt) : 'n/a',
      type: 'payment',
    },
    {
      title: 'Yêu cầu chờ duyệt',
      detail: pendingRequest ? `${pendingRequest.user_id?.name || 'Người dùng'} gửi yêu cầu đăng ký làm chủ sân.` : 'Không có yêu cầu cần xử lý',
      time: pendingRequest ? getTimeAgo(pendingRequest.createdAt) : 'n/a',
      type: 'danger',
    },
  ];

  // Đo lường tài nguyên thực tế từ tiến trình Node.js, OS và kết nối Mongoose
  const memUsage = process.memoryUsage();
  const heapUsedMb = Math.round(memUsage.heapUsed / (1024 * 1024));
  const heapTotalMb = Math.max(1, Math.round(memUsage.heapTotal / (1024 * 1024)));
  const heapPercent = Math.min(100, Math.round((heapUsedMb / heapTotalMb) * 100));
  const cpuCores = Math.max(1, os.cpus()?.length || 1);
  const totalSysMemGb = (os.totalmem() / (1024 ** 3)).toFixed(1);
  const freeSysMemGb = (os.freemem() / (1024 ** 3)).toFixed(1);
  const sysMemPercent = Math.min(100, Math.round(((os.totalmem() - os.freemem()) / Math.max(1, os.totalmem())) * 100));
  const dbReady = mongoose.connection.readyState === 1;

  const healthMetrics = [
    { label: 'NODE HEAP MEM', value: `${heapUsedMb} / ${heapTotalMb} MB`, width: `${heapPercent}%` },
    { label: `RAM (${cpuCores} CORES)`, value: `${sysMemPercent}% (Free ${freeSysMemGb}/${totalSysMemGb}GB)`, width: `${sysMemPercent}%` },
    { label: 'MONGODB STATE', value: dbReady ? 'CONNECTED (READY)' : 'DISCONNECTED', width: dbReady ? '100%' : '10%' },
  ];

  return {
    stats: {
      totalUsers,
      totalOwners,
      totalVenues,
      pendingRequests,
      totalBookings,
      newBookingsThisMonth,
      revenueThisMonth: totalPlatformRevenueThisMonth,
      grossRevenueThisMonth: totalGrossRevenueThisMonth,
      completionRate,
    },
    trends: {
      users: usersChange,
      owners: ownersChange,
      venues: venuesChange,
      bookings: bookingsChange,
    },
    recentActivities,
    distribution,
    healthMetrics,
    revenueSeries,
    revenueRecords: revenueBookings,
    bookingWeek,
    peakBookingDay,
    topVenues,
    venuesSummary: venues,
    newUsers: recentUsers,
    users: recentUsers,
    ownerRequests: pendingOwnerRequests,
    managedVenues: recentVenues,
  };
};

const getUsers = async () => {
  const users = await User.find().sort({ createdAt: -1 }).lean();
  return users.map((user) => ({
    ...user,
    isActive: user.isActive !== false,
    role: user.role || 'player',
  }));
};

const getUserDetail = async (id) => {
  const user = await User.findById(id).lean();
  if (!user) return null;

  const profile = await Profile.findOne({ user_id: user._id }).lean();
  const bookingsCount = await Booking.countDocuments({ user_id: user._id });
  return {
    ...user,
    isActive: user.isActive !== false,
    role: user.role || 'player',
    profile: profile || null,
    bookingsCount,
  };
};

const getOwners = async () => {
  const owners = await User.find({ role: 'owner' }).sort({ createdAt: -1 }).lean();
  return owners.map((owner) => ({
    ...owner,
    isActive: owner.isActive !== false,
  }));
};

const getOwnerDetail = async (id) => {
  const user = await User.findById(id).lean();
  if (!user || user.role !== 'owner') return null;

  const profile = await Profile.findOne({ user_id: user._id }).lean();
  const venues = await Venue.find({ owner_id: user._id }).sort({ createdAt: -1 }).lean();

  return {
    ...user,
    isActive: user.isActive !== false,
    profile: profile || null,
    venues,
  };
};

const getVenues = async () => {
  const venues = await Venue.find().sort({ createdAt: -1 }).populate('owner_id', 'name email role phone').lean();
  return venues.map((venue) => ({
    ...venue,
    owner_id: venue.owner_id || null,
  }));
};

const getVenueDetail = async (id) => {
  const venue = await Venue.findById(id).populate('owner_id', 'name email role phone avatar isActive').lean();
  if (!venue) return null;
  const courts = await Court.find({ venue_id: venue._id }).lean();
  const bookingsCount = await Booking.countDocuments({ venue_id: venue._id });
  return {
    ...venue,
    courts: courts || [],
    bookingsCount,
  };
};

// Bookings Management
const getBookings = async () => {
  const bookings = await Booking.find()
    .sort({ createdAt: -1 })
    .populate('user_id', 'name email phone avatar')
    .populate('venue_id', 'name province detailed_address owner_id')
    .populate('court_id', 'name sport_type defaultPricePerHour')
    .lean();

  return bookings.map((b) => ({
    ...b,
    commission: Number(b.total_price || 0) * PLATFORM_COMMISSION_RATE,
  }));
};

const getBookingDetail = async (id) => {
  return Booking.findById(id)
    .populate('user_id', 'name email phone avatar')
    .populate({
      path: 'venue_id',
      select: 'name province detailed_address owner_id',
      populate: { path: 'owner_id', select: 'name email phone' },
    })
    .populate('court_id', 'name sport_type defaultPricePerHour')
    .lean();
};

const updateBookingStatus = async (id, status, cancel_reason = '', reviewerUser = null) => {
  const booking = await Booking.findById(id);
  if (!booking) return null;

  booking.status = status;
  if (cancel_reason) {
    booking.cancel_reason = cancel_reason;
  }
  await booking.save();

  // Gửi thông báo cho khách hàng
  try {
    const isCancelled = status === 'cancelled';
    const isConfirmed = status === 'confirmed';
    const isCompleted = status === 'completed';

    let title = 'Cập nhật trạng thái đơn đặt sân';
    let message = `Đơn đặt sân của bạn đã được Admin cập nhật sang trạng thái: ${status}`;

    if (isCancelled) {
      title = 'Đơn đặt sân đã bị hủy';
      message = `Đơn đặt sân của bạn đã bị hủy.${cancel_reason ? ` Lý do: ${cancel_reason}` : ''}`;
    } else if (isConfirmed) {
      title = 'Đơn đặt sân đã được xác nhận';
      message = 'Đơn đặt sân của bạn đã được xác nhận thành công.';
    } else if (isCompleted) {
      title = 'Đơn đặt sân đã hoàn tất';
      message = 'Đơn đặt sân của bạn đã hoàn tất. Cảm ơn bạn đã sử dụng dịch vụ!';
    }

    await notificationService.createNotification({
      user_id: booking.user_id,
      type: isCancelled ? 'BOOKING_CANCELLED' : isConfirmed ? 'BOOKING_CONFIRMED' : 'BOOKING_COMPLETED',
      title,
      message,
      targetId: booking._id,
      targetUrl: '/my-bookings',
      actorId: reviewerUser?._id || null,
      actorName: 'Admin',
      metadata: {
        bookingId: booking._id,
        status,
        reason: cancel_reason,
      },
    });
  } catch (notifErr) {
    console.error('Lỗi tạo notification khi cập nhật booking:', notifErr);
  }

  return booking;
};

const getRequests = async () => {
  return OwnerRequest.find().sort({ createdAt: -1 }).populate('user_id', 'name email role').lean();
};

const getRequestDetail = async (id) => {
  const request = await OwnerRequest.findById(id).populate('user_id', 'name email role phone avatar isActive').lean();
  if (!request) return null;

  const applicantProfile = request.user_id ? await Profile.findOne({ user_id: request.user_id._id || request.user_id }).lean() : null;
  const response = {
    ...request,
    profile: applicantProfile,
  };

  if (request.type === 'venue_registration') {
    const venueId = request.payload?.venueId || request.payload?.venue_id || request.payload?._id;
    const venue = venueId ? await Venue.findById(venueId).populate('owner_id', 'name email role phone avatar').lean() : null;
    response.venue = venue || request.payload || null;
  }

  if (request.type === 'become_owner') {
    response.applicantProfile = applicantProfile;
  }

  return response;
};

const toggleUserStatus = async (id, explicitIsActive) => {
  const user = await User.findById(id);
  if (!user) return null;

  if (typeof explicitIsActive === 'boolean') {
    user.isActive = explicitIsActive;
  } else {
    user.isActive = user.isActive === false;
  }

  await user.save();
  return user;
};

const updateVenueStatus = async (id, status, reviewerUser, reason = '') => {
  const venue = await Venue.findById(id);
  if (!venue) return null;

  venue.status = status;
  await venue.save();

  // Đồng bộ trạng thái của OwnerRequest liên quan và đánh dấu đã đọc thông báo Admin
  try {
    const relatedRequest = await OwnerRequest.findOne({
      $or: [{ 'payload.venueId': venue._id }, { 'payload.venue_id': venue._id }],
      status: 'pending',
    });
    if (relatedRequest) {
      relatedRequest.status = status === 'approved' ? 'approved' : 'rejected';
      relatedRequest.reviewed_by = reviewerUser?._id;
      relatedRequest.reviewed_at = new Date();
      if (reason) relatedRequest.note = reason;
      await relatedRequest.save();
      await notificationService.markAdminNotificationsAsReadByTarget([venue._id, relatedRequest._id]);
    } else {
      await notificationService.markAdminNotificationsAsReadByTarget([venue._id]);
    }
  } catch (syncErr) {
    console.error('Lỗi đồng bộ OwnerRequest khi đổi trạng thái sân:', syncErr);
  }

  try {
    const isApproved = status === 'approved';
    const isRejected = status === 'rejected';
    const isLocked = status === 'locked';
    let notifType = 'VENUE_APPROVED';
    let notifTitle = 'Sân của bạn đã được duyệt';
    let notifMessage = `Cơ sở sân "${venue.name}" của bạn đã được Admin phê duyệt thành công!`;

    if (isRejected) {
      notifType = 'VENUE_REJECTED';
      notifTitle = 'Đăng ký sân bị từ chối';
      notifMessage = `Cơ sở sân "${venue.name}" của bạn đã bị từ chối.${reason ? ` Lý do: ${reason}` : ''}`;
    } else if (isLocked) {
      notifType = 'VENUE_REJECTED';
      notifTitle = 'Sân của bạn đã bị tạm khóa';
      notifMessage = `Cơ sở sân "${venue.name}" của bạn đã bị Admin tạm khóa.${reason ? ` Lý do: ${reason}` : ''}`;
    }

    await notificationService.createNotification({
      user_id: venue.owner_id,
      type: notifType,
      title: notifTitle,
      message: notifMessage,
      targetId: venue._id,
      targetUrl: '/dashboard',
      actorId: reviewerUser?._id,
      actorName: 'Admin',
      metadata: {
        venueId: venue._id,
        venueName: venue.name,
        status,
        reason: reason || '',
      },
    });
  } catch (notifErr) {
    console.error('Lỗi tạo notification khi đổi trạng thái sân:', notifErr);
  }

  return venue;
};

const getComments = async (search = '') => {
  const query = {};
  if (search && search.trim()) {
    query.content = { $regex: new RegExp(escapeRegex(search.trim()), 'i') };
  }
  const rows = await Comment.find(query)
    .populate('user_id', 'name email avatar phone isActive role')
    .populate({
      path: 'post_id',
      select: 'title sport_type status publishStatus user_id',
      populate: { path: 'user_id', select: 'name avatar' },
    })
    .sort({ createdAt: -1 })
    .lean();

  return rows.map((row) => ({
    ...row,
    post_id: row.post_id
      ? {
          ...row.post_id,
          sport: row.post_id.sport_type,
          author_id: row.post_id.user_id,
        }
      : null,
  }));
};

const deleteCommentAdmin = async (commentId, reason = '', reviewerUser = null) => {
  const comment = await Comment.findById(commentId).populate('user_id', 'name email');
  if (!comment) {
    const error = new Error('Không tìm thấy bình luận');
    error.statusCode = 404;
    throw error;
  }

  await comment.deleteOne();
  await Post.findByIdAndUpdate(comment.post_id, { $inc: { commentCount: -1 } });

  if (comment.user_id) {
    try {
      await notificationService.createNotification({
        user_id: comment.user_id._id || comment.user_id,
        type: 'POST_REJECTED',
        title: 'Bình luận của bạn đã bị gỡ',
        message: `Bình luận "${comment.content.length > 40 ? comment.content.substring(0, 40) + '...' : comment.content}" đã bị Admin xóa do vi phạm tiêu chuẩn cộng đồng.${reason ? ` Lý do: ${reason}` : ''}`,
        targetId: comment.post_id,
        targetUrl: '/social',
        actorId: reviewerUser?._id,
        actorName: 'Admin',
        metadata: {
          commentId: comment._id,
          reason: reason || '',
        },
      });
    } catch (notifErr) {
      console.error('Lỗi gửi thông báo xóa bình luận:', notifErr);
    }
  }

  return comment;
};

module.exports = {
  getDashboardData,
  getUsers,
  getUserDetail,
  getOwners,
  getOwnerDetail,
  getVenues,
  getVenueDetail,
  getBookings,
  getBookingDetail,
  updateBookingStatus,
  getRequests,
  getRequestDetail,
  toggleUserStatus,
  updateVenueStatus,
  getComments,
  deleteCommentAdmin,
};
