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
const auditService = require('./auditService');
const systemSettingService = require('./systemSettingService');

const DEFAULT_COMMISSION_RATE = 0.05;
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

const buildRevenueSeries = (bookings, rangeName, commissionRate = DEFAULT_COMMISSION_RATE, now = new Date()) => {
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
        current.value += Number(booking.total_price || 0) * commissionRate;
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
      const value = Number(booking.total_price || 0) * commissionRate;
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
        current.value += Number(booking.total_price || 0) * commissionRate;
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
      current.value += Number(booking.total_price || 0) * commissionRate;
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
  const { commissionRate = DEFAULT_COMMISSION_RATE } = await systemSettingService.getPlatformSettings();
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
    // Tổng giá trị giao dịch GMV tháng này (không tính đơn khách vãng lai miễn hoa hồng)
    Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: monthAgo },
          is_walk_in: { $ne: true },
          dispute_status: { $ne: 'refunded' },
          status: { $in: ['confirmed', 'completed'] },
        },
      },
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
      is_walk_in: { $ne: true },
      dispute_status: { $ne: 'refunded' },
      status: { $in: ['confirmed', 'completed'] },
    }).select('createdAt total_price venue_id').populate('venue_id', '_id name region province').lean(),
    Booking.aggregate([
      {
        $match: {
          is_walk_in: { $ne: true },
          dispute_status: { $ne: 'refunded' },
          status: { $in: ['confirmed', 'completed'] },
        },
      },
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
          revenue: { $multiply: ['$revenue', commissionRate] },
          grossRevenue: '$revenue',
          image: { $ifNull: [{ $arrayElemAt: ['$venue.images', 0] }, ''] },
        },
      },
    ]),
  ]);

  const totalPlatformRevenueThisMonth = Math.round(totalGrossRevenueThisMonth * commissionRate);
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
    '7d': buildRevenueSeries(revenueBookings, '7d', commissionRate, now),
    '30d': buildRevenueSeries(revenueBookings, '30d', commissionRate, now),
    '90d': buildRevenueSeries(revenueBookings, '90d', commissionRate, now),
    '1y': buildRevenueSeries(revenueBookings, '1y', commissionRate, now),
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
  const EquipmentRental = require('../models/EquipmentRental');
  const { commissionRate, maxUnsettledCommissionVnd } = await systemSettingService.getPlatformSettings();
  const owners = await User.find({ role: 'owner' }).sort({ createdAt: -1 }).lean();
  if (!owners.length) return [];

  const ownerIds = owners.map((o) => o._id);
  const venues = await Venue.find({ owner_id: { $in: ownerIds } }).select('_id owner_id name status').lean();

  const venueIds = venues.map((v) => v._id);
  const [bookings, standaloneRentals] = venueIds.length
    ? await Promise.all([
        Booking.find({
          venue_id: { $in: venueIds },
          is_walk_in: { $ne: true },
          dispute_status: { $ne: 'refunded' },
          status: { $in: ['confirmed', 'completed'] },
        })
          .select('venue_id total_price end_time owner_confirmed_completed commission_amount commission_paid_to_system dispute_status status')
          .lean(),
        EquipmentRental.find({
          venue_id: { $in: venueIds },
          rental_mode: 'standalone_online',
          status: { $ne: 'cancelled' },
        })
          .select('venue_id rental_fee_total compensation_fee end_time paid commission_amount commission_paid_to_system status')
          .lean(),
      ])
    : [[], []];

  const venuesByOwner = new Map();
  const ownerByVenue = new Map();
  venues.forEach((v) => {
    const oid = String(v.owner_id);
    ownerByVenue.set(String(v._id), oid);
    if (!venuesByOwner.has(oid)) venuesByOwner.set(oid, []);
    venuesByOwner.get(oid).push(v);
  });

  const nowMs = Date.now();
  const ledgerByOwner = new Map();
  const ensureAcc = (oid) => {
    if (!ledgerByOwner.has(oid)) {
      ledgerByOwner.set(oid, {
        grossRevenue: 0,
        settledCommission: 0,
        unsettledCommission: 0,
        unsettledBookingsCount: 0,
      });
    }
    return ledgerByOwner.get(oid);
  };

  bookings.forEach((b) => {
    const oid = ownerByVenue.get(String(b.venue_id));
    if (!oid) return;
    const acc = ensureAcc(oid);
    const price = Number(b.total_price || 0);
    acc.grossRevenue += price;
    if (b.commission_paid_to_system) {
      acc.settledCommission += Number(b.commission_amount || Math.round(price * commissionRate));
    } else if (
      b.dispute_status !== 'reported' &&
      (b.status === 'completed' ||
        b.owner_confirmed_completed ||
        (b.status === 'confirmed' && new Date(b.end_time).getTime() <= nowMs))
    ) {
      acc.unsettledCommission += Math.round(price * commissionRate);
      acc.unsettledBookingsCount += 1;
    }
  });

  standaloneRentals.forEach((r) => {
    const oid = ownerByVenue.get(String(r.venue_id));
    if (!oid) return;
    const isRecognized = ['handed_over', 'returned', 'damaged'].includes(r.status) || Boolean(r.paid);
    if (!isRecognized) return;
    const acc = ensureAcc(oid);
    const rentalBase = Number(r.rental_fee_total || 0);
    acc.grossRevenue += rentalBase + Number(r.compensation_fee || 0);
    const comm = Number(r.commission_amount || Math.round(rentalBase * commissionRate));
    if (r.commission_paid_to_system) {
      acc.settledCommission += comm;
    } else if (
      ['handed_over', 'returned', 'damaged'].includes(r.status) ||
      (r.status === 'reserved' && r.paid && new Date(r.end_time).getTime() <= nowMs)
    ) {
      acc.unsettledCommission += comm;
      acc.unsettledBookingsCount += 1;
    }
  });

  return owners.map((owner) => {
    const oid = String(owner._id);
    const ownerVenues = venuesByOwner.get(oid) || [];
    const ledger = ledgerByOwner.get(oid) || {
      grossRevenue: 0,
      settledCommission: 0,
      unsettledCommission: 0,
      unsettledBookingsCount: 0,
    };
    return {
      ...owner,
      isActive: owner.isActive !== false,
      venueCount: ownerVenues.length,
      approvedVenueCount: ownerVenues.filter((v) => v.status === 'approved').length,
      grossRevenue: ledger.grossRevenue,
      settledCommission: ledger.settledCommission,
      unsettledCommission: ledger.unsettledCommission,
      unsettledBookingsCount: ledger.unsettledBookingsCount,
      maxUnsettledCommissionVnd,
      isOverDebtLimit: ledger.unsettledCommission >= maxUnsettledCommissionVnd,
    };
  });
};

const handleOwnerDebtAction = async (ownerId, action, reason = '', adminUser = null) => {
  const owner = await User.findById(ownerId);
  if (!owner || owner.role !== 'owner') {
    const err = new Error('Không tìm thấy tài khoản Chủ sân');
    err.statusCode = 404;
    throw err;
  }

  if (action === 'remind') {
    await notificationService.createNotification({
      user_id: owner._id,
      type: 'COMMISSION_REMINDER',
      title: 'Nhắc nhở quyết toán phí hoa hồng sàn PlayNEX',
      message:
        reason ||
        'Khoản phí hoa hồng sàn chưa quyết toán của bạn đã đến kỳ đối soát. Vui lòng truy cập Bảng quản lý sân để nộp qua VNPay nhằm tránh gián đoạn hiển thị cơ sở.',
      targetId: owner._id,
      targetUrl: '/owner/finance',
      actorId: adminUser?._id || null,
      actorName: 'Ban quản trị PlayNEX',
      metadata: { action: 'remind' },
    });

    await auditService.recordAuditLog({
      adminUser,
      action: 'REMIND_OWNER_COMMISSION',
      targetType: 'owner',
      targetId: owner._id,
      summary: `Gửi thông báo nhắc nợ hoa hồng tới Chủ sân ${owner.name} (${owner.email})`,
      metadata: { reason },
    });

    return { message: `Đã gửi thông báo nhắc quyết toán hoa hồng tới Chủ sân ${owner.name}!` };
  }

  if (action === 'lock_venues') {
    const lockReason = reason || 'Tạm khóa hiển thị do nợ phí hoa hồng sàn quá hạn mức đối soát';
    const result = await Venue.updateMany(
      { owner_id: owner._id, status: 'approved' },
      { $set: { status: 'locked' } }
    );

    await notificationService.createNotification({
      user_id: owner._id,
      type: 'VENUE_REJECTED',
      title: 'Tạm khóa cơ sở sân do quá hạn công nợ hoa hồng',
      message: `Các cơ sở sân của bạn đã bị tạm khóa hiển thị công khai. Lý do: ${lockReason}. Vui lòng hoàn tất quyết toán hoa hồng tại Bảng quản lý sân để mở lại.`,
      targetId: owner._id,
      targetUrl: '/owner/finance',
      actorId: adminUser?._id || null,
      actorName: 'Ban quản trị PlayNEX',
      metadata: { action: 'lock_venues', lockedCount: result.modifiedCount, reason: lockReason },
    });

    await auditService.recordAuditLog({
      adminUser,
      action: 'LOCK_OVERDUE_OWNER_VENUES',
      targetType: 'owner',
      targetId: owner._id,
      summary: `Tạm khóa ${result.modifiedCount} cơ sở sân của Chủ sân ${owner.name} do nợ phí hoa hồng`,
      metadata: { lockedCount: result.modifiedCount, reason: lockReason },
    });

    return {
      lockedCount: result.modifiedCount,
      message: `Đã tạm khóa ${result.modifiedCount} cơ sở sân của Chủ sân ${owner.name} và gửi thông báo chế tài công nợ.`,
    };
  }

  const err = new Error('Hành động xử lý công nợ không hợp lệ (chỉ hỗ trợ remind hoặc lock_venues)');
  err.statusCode = 400;
  throw err;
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
  const { commissionRate } = await systemSettingService.getPlatformSettings();
  const bookings = await Booking.find()
    .sort({ createdAt: -1 })
    .populate('user_id', 'name email phone avatar')
    .populate('venue_id', 'name province detailed_address owner_id')
    .populate('court_id', 'name sport_type defaultPricePerHour')
    .lean();

  return bookings.map((b) => ({
    ...b,
    commission: b.is_walk_in ? 0 : Math.round(Number(b.total_price || 0) * commissionRate),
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
  if (status === 'confirmed') {
    const err = new Error(
      'Quản trị viên không xác nhận nhận khách thay Chủ sân. Chỉ Chủ sân trực tiếp vận hành mới được xác nhận đơn pending.'
    );
    err.statusCode = 403;
    throw err;
  }

  const booking = await Booking.findById(id);
  if (!booking) return null;

  const now = new Date();
  const cleanReason = String(cancel_reason || '').trim();
  const updateFields = { status };
  if (status === 'cancelled') {
    updateFields.cancelled_by = 'admin';
    updateFields.cancelled_at = now;
    if (cleanReason) {
      updateFields.cancel_reason = cleanReason;
    }
    if (booking.deposit_paid && (!booking.dispute_status || booking.dispute_status === 'none')) {
      updateFields.dispute_status = 'refunded';
      updateFields.refunded_at = now;
      updateFields.dispute_resolved_note = cleanReason || 'Ban quản trị hủy đơn và hoàn tiền cọc cho khách hàng.';
    }
  } else if (cleanReason) {
    updateFields.cancel_reason = cleanReason;
  }

  if (booking.group_id) {
    await Booking.updateMany({ group_id: booking.group_id }, { $set: updateFields });
    Object.assign(booking, updateFields);
  } else {
    Object.assign(booking, updateFields);
    await booking.save();
  }

  if (status === 'cancelled') {
    const { syncBookingCancellationSideEffects } = require('./bookingService');
    await syncBookingCancellationSideEffects(
      [booking._id, booking.group_id].filter(Boolean),
      cleanReason || 'Quản trị viên hủy đơn đặt sân'
    );
  }

  await auditService.recordAuditLog({
    adminUser: reviewerUser,
    action: `BOOKING_${String(status).toUpperCase()}`,
    targetType: 'booking',
    targetId: booking._id,
    summary: `Cập nhật trạng thái đơn #${String(booking._id).slice(-6).toUpperCase()} sang ${status}`,
    metadata: { status, cancel_reason },
  });

  // Gửi thông báo cho khách hàng
  try {
    const isCancelled = status === 'cancelled';
    const isCompleted = status === 'completed';

    let title = 'Cập nhật trạng thái đơn đặt sân';
    let message = `Đơn đặt sân của bạn đã được Admin cập nhật sang trạng thái: ${status}`;

    if (isCancelled) {
      title = 'Đơn đặt sân đã bị hủy bởi Quản trị viên';
      message = `Đơn đặt sân của bạn đã bị hủy.${cancel_reason ? ` Lý do: ${cancel_reason}` : ''}`;
    } else if (isCompleted) {
      title = 'Đơn đặt sân đã hoàn tất';
      message = 'Đơn đặt sân của bạn đã hoàn tất. Cảm ơn bạn đã sử dụng dịch vụ!';
    }

    if (!booking.is_walk_in) {
      await notificationService.createNotification({
        user_id: booking.user_id,
        type: isCancelled ? 'BOOKING_CANCELLED' : 'BOOKING_COMPLETED',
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
    }
  } catch (notifErr) {
    console.error('Lỗi tạo notification khi cập nhật booking:', notifErr);
  }

  return booking;
};

const resolveBookingDispute = async (id, resolution, note = '', adminUser = null) => {
  if (!['refund', 'reject'].includes(resolution)) {
    const err = new Error("resolution phải là 'refund' (chấp nhận hoàn cọc) hoặc 'reject' (từ chối khiếu nại)");
    err.statusCode = 400;
    throw err;
  }

  const booking = await Booking.findById(id).populate('venue_id', 'name owner_id');
  if (!booking) {
    const err = new Error('Không tìm thấy đơn đặt sân cần xử lý khiếu nại');
    err.statusCode = 404;
    throw err;
  }

  const now = new Date();
  const cleanNote = String(note || '').trim();
  const isRefund = resolution === 'refund';

  const updateFields = isRefund
    ? {
        dispute_status: 'refunded',
        dispute_resolved_note: cleanNote || 'Ban quản trị xác nhận sự cố từ phía sân và hoàn tiền cọc cho khách hàng.',
        refunded_at: now,
        status: 'cancelled',
        cancelled_by: booking.cancelled_by || 'admin',
        cancelled_at: booking.cancelled_at || now,
        cancel_reason: `Giải quyết khiếu nại — Hoàn cọc: ${cleanNote || 'Theo quyết định của Ban quản trị PlayNEX'}`,
      }
    : {
        dispute_status: 'rejected',
        dispute_resolved_note: cleanNote || 'Không đủ căn cứ hoàn cọc theo quy định đặt sân.',
      };

  if (booking.group_id) {
    await Booking.updateMany({ group_id: booking.group_id }, { $set: updateFields });
  } else {
    Object.assign(booking, updateFields);
    await booking.save();
  }
  Object.assign(booking, updateFields);

  if (isRefund) {
    const { syncBookingCancellationSideEffects } = require('./bookingService');
    await syncBookingCancellationSideEffects(
      [booking._id, booking.group_id].filter(Boolean),
      updateFields.cancel_reason
    );
  }

  try {
    await notificationService.createNotification({
      user_id: booking.user_id,
      type: 'DISPUTE_RESOLVED',
      title: isRefund ? 'Khiếu nại được chấp thuận — Đã xác nhận hoàn cọc' : 'Kết quả xử lý khiếu nại đơn đặt sân',
      message: isRefund
        ? `Ban quản trị PlayNEX đã chấp thuận khiếu nại cho đơn #${String(booking._id).slice(-6).toUpperCase()} tại "${booking.venue_id?.name || 'Cơ sở'}" và xác nhận hoàn tiền cọc. Ghi chú: ${booking.dispute_resolved_note}`
        : `Khiếu nại cho đơn #${String(booking._id).slice(-6).toUpperCase()} đã được phản hồi: ${booking.dispute_resolved_note}`,
      targetId: booking._id,
      targetUrl: '/my-bookings',
      actorId: adminUser?._id || null,
      actorName: 'Ban quản trị PlayNEX',
      metadata: {
        bookingId: booking._id,
        resolution,
        note: booking.dispute_resolved_note,
      },
    });

    if (booking.venue_id?.owner_id) {
      await notificationService.createNotification({
        user_id: booking.venue_id.owner_id,
        type: 'DISPUTE_RESOLVED',
        title: `Kết luận phân xử khiếu nại đơn #${String(booking._id).slice(-6).toUpperCase()}`,
        message: isRefund
          ? `Ban quản trị đã duyệt hoàn tiền cọc cho khách hàng đối với đơn #${String(booking._id).slice(-6).toUpperCase()} tại "${booking.venue_id.name}". Kết luận: ${booking.dispute_resolved_note}`
          : `Ban quản trị đã từ chối yêu cầu khiếu nại hoàn cọc đối với đơn #${String(booking._id).slice(-6).toUpperCase()} tại "${booking.venue_id.name}". Kết luận: ${booking.dispute_resolved_note}`,
        targetId: booking._id,
        targetUrl: '/owner/dashboard',
        actorId: adminUser?._id || null,
        actorName: 'Ban quản trị PlayNEX',
        metadata: {
          bookingId: booking._id,
          resolution,
          note: booking.dispute_resolved_note,
        },
      });
    }
  } catch (err) {
    console.error('Lỗi gửi thông báo giải quyết khiếu nại:', err.message);
  }

  await auditService.recordAuditLog({
    adminUser,
    action: isRefund ? 'DISPUTE_APPROVE_REFUND' : 'DISPUTE_REJECT',
    targetType: 'booking',
    targetId: booking._id,
    summary: `${isRefund ? 'Chấp thuận hoàn cọc' : 'Từ chối khiếu nại'} cho đơn #${String(booking._id).slice(-6).toUpperCase()}`,
    metadata: { resolution, note: booking.dispute_resolved_note },
  });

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

const toggleUserStatus = async (id, explicitIsActive, adminUser = null) => {
  const user = await User.findById(id);
  if (!user) return null;

  if (typeof explicitIsActive === 'boolean') {
    user.isActive = explicitIsActive;
  } else {
    user.isActive = user.isActive === false;
  }

  await user.save();

  await auditService.recordAuditLog({
    adminUser,
    action: user.isActive ? 'UNLOCK_USER' : 'LOCK_USER',
    targetType: user.role === 'owner' ? 'owner' : 'user',
    targetId: user._id,
    summary: `${user.isActive ? 'Mở khóa' : 'Khóa'} tài khoản ${user.name} (${user.email})`,
    metadata: { isActive: user.isActive, role: user.role },
  });

  return user;
};

const updateVenueStatus = async (id, status, reviewerUser, reason = '') => {
  const venue = await Venue.findById(id);
  if (!venue) return null;

  venue.status = status;
  await venue.save();

  if (status === 'approved') {
    const { ensureCourts } = require('./venueService');
    await ensureCourts(venue);
  }

  await auditService.recordAuditLog({
    adminUser: reviewerUser,
    action: `VENUE_${String(status).toUpperCase()}`,
    targetType: 'venue',
    targetId: venue._id,
    summary: `Chuyển trạng thái cơ sở sân "${venue.name}" sang ${status}`,
    metadata: { status, reason },
  });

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
      if (reason) {
        relatedRequest.description = `${relatedRequest.description || ''}\nAdmin: ${reason}`.trim();
      }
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
      targetUrl: '/owner/venues',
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

const recordRequestReviewAudit = async (request, status, note, adminUser) => {
  await auditService.recordAuditLog({
    adminUser,
    action: status === 'approved' ? 'APPROVE_OWNER_REQUEST' : 'REJECT_OWNER_REQUEST',
    targetType: 'owner_request',
    targetId: request?._id,
    summary: `${status === 'approved' ? 'Phê duyệt' : 'Từ chối'} hồ sơ ${request?.type === 'become_owner' ? 'nâng cấp Chủ sân' : 'đăng ký cơ sở sân'}`,
    metadata: { type: request?.type, status, note },
  });
};

const getSystemSettings = async () => {
  return systemSettingService.getPlatformSettings();
};

const updateSystemSettings = async (updates, adminUser) => {
  const settings = await systemSettingService.updatePlatformSettings(updates, adminUser?._id);
  await auditService.recordAuditLog({
    adminUser,
    action: 'UPDATE_SYSTEM_SETTINGS',
    targetType: 'system_setting',
    targetId: 'platform_config',
    summary: `Cập nhật tham số vận hành sàn (Hoa hồng: ${Math.round(settings.commissionRate * 100)}%, Giữ chỗ VNPay: ${settings.vnpayHoldMinutes}p, Chốt hủy: ${settings.cancellationCutoffHours}h)`,
    metadata: updates,
  });
  return settings;
};

const getAuditLogs = async (options) => {
  return auditService.listAuditLogs(options);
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
  await Post.updateOne({ _id: comment.post_id, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });

  await auditService.recordAuditLog({
    adminUser: reviewerUser,
    action: 'DELETE_COMMENT',
    targetType: 'comment',
    targetId: comment._id,
    summary: `Xóa bình luận vi phạm của ${comment.user_id?.name || 'người dùng'}`,
    metadata: { reason },
  });

  if (comment.user_id) {
    try {
      await notificationService.createNotification({
        user_id: comment.user_id._id || comment.user_id,
        type: 'POST_REJECTED',
        title: 'Bình luận của bạn đã bị gỡ',
        message: `Bình luận "${comment.content.length > 40 ? comment.content.substring(0, 40) + '...' : comment.content}" đã bị Admin xóa do vi phạm tiêu chuẩn cộng đồng.${reason ? ` Lý do: ${reason}` : ''}`,
        targetId: comment.post_id,
        targetUrl: '/community',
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
  handleOwnerDebtAction,
  getVenues,
  getVenueDetail,
  getBookings,
  getBookingDetail,
  updateBookingStatus,
  resolveBookingDispute,
  getRequests,
  getRequestDetail,
  toggleUserStatus,
  updateVenueStatus,
  recordRequestReviewAudit,
  getSystemSettings,
  updateSystemSettings,
  getAuditLogs,
  getComments,
  deleteCommentAdmin,
};
