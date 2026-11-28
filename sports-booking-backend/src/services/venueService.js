const mongoose = require('mongoose');
const Venue = require('../models/Venue');
const Court = require('../models/Court');
const Booking = require('../models/Booking');
const Rating = require('../models/Rating');
const OwnerRequest = require('../models/OwnerRequest');
const { generateUniqueSlug } = require('../utils/slugify');
const { calculateHaversineDistanceKm, resolveVenueCoordinates } = require('../utils/geoService');
const { BOOKING_STATUS, HTTP_STATUS } = require('../constants');

const enrichVenueWithGeo = (venueDoc, userLat, userLng) => {
  const obj = typeof venueDoc.toObject === 'function' ? venueDoc.toObject() : { ...venueDoc };
  const coordinates = resolveVenueCoordinates(obj);
  obj.coordinates = coordinates;

  const hasUserCoords =
    userLat !== undefined &&
    userLat !== null &&
    userLat !== '' &&
    userLng !== undefined &&
    userLng !== null &&
    userLng !== '';

  if (hasUserCoords) {
    obj.distanceKm = calculateHaversineDistanceKm(userLat, userLng, coordinates.lat, coordinates.lng);
  } else {
    obj.distanceKm = null;
  }
  return obj;
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Tạo Venue mới. Luôn khởi tạo status='pending' — chờ Admin duyệt trước khi
 * hiển thị công khai (theo đúng quy trình kiểm duyệt trong đặc tả).
 */
const createVenue = async (ownerOrId, data) => {
  const User = require('../models/User');
  const ownerDoc =
    ownerOrId && typeof ownerOrId === 'object' && ownerOrId.role
      ? ownerOrId
      : await User.findById(ownerOrId).select('role isActive name');

  if (!ownerDoc || !ownerDoc.isActive || ownerDoc.role !== 'owner') {
    const err = new Error('Chỉ tài khoản đã được duyệt làm Chủ sân mới được phép đăng ký cơ sở sân mới.');
    err.statusCode = HTTP_STATUS.FORBIDDEN;
    throw err;
  }

  const ownerId = ownerDoc._id;
  const existingPendingVenue = await Venue.exists({
    owner_id: ownerId,
    name: data.name,
    status: 'pending',
  });
  if (existingPendingVenue) {
    const error = new Error('Cơ sở này đã được đăng ký và đang chờ admin xét duyệt.');
    error.statusCode = 409;
    throw error;
  }

  const venue = await Venue.create({
    ...data,
    court_count: Number(data.court_count || 1),
    owner_id: ownerId,
    status: 'pending',
  });
  await ensureCourts(venue);

  // Tự động tạo bản ghi OwnerRequest gắn liền với cơ sở mới để đảm bảo tính nguyên tử trên bảng duyệt Admin
  const request = await OwnerRequest.create({
    user_id: ownerId,
    type: 'venue_registration',
    title: 'Đăng ký sân mới',
    description: `Đăng ký sân: ${venue.name}`,
    payload: { venueId: venue._id },
    status: 'pending',
  });

  venue._createdRequest = request;
  return venue;
};

const ensureCourts = async (venue) => {
  const existingCount = await Court.countDocuments({ venue_id: venue._id });
  const targetCount = Number(venue.court_count || 1);
  if (existingCount >= targetCount) return;
  await Court.insertMany(Array.from({ length: targetCount - existingCount }, (_, index) => ({
    venue_id: venue._id,
    name: `Sân số ${existingCount + index + 1}`,
    sport_type: 'other',
    defaultPricePerHour: Number(venue.price_per_hour || 0),
  })));
};


/**
 * Tìm kiếm & lọc Venue công khai (chỉ trả về venue đã được duyệt: status='approved').
 * Hỗ trợ filter: sport_type (qua Court liên quan — xử lý đơn giản bằng area/keyword ở đây,
 * lọc theo môn thể thao cụ thể sẽ nằm ở tầng Court/API tìm kiếm nâng cao sau này),
 * region, province, keyword (tên/địa chỉ), minPrice/maxPrice (qua defaultPricePerHour của Court).
 */
const searchVenues = async ({
  area,
  keyword,
  sport,
  region,
  province,
  lat,
  lng,
  maxDistanceKm,
  sortByDistance,
  page = 1,
  limit = 100,
}) => {
  const query = { status: 'approved', isArchived: { $ne: true } };

  if (area) query.detailed_address = { $regex: new RegExp(escapeRegex(area), 'i') };
  if (region && region !== 'Tất cả') query.region = { $regex: new RegExp(escapeRegex(region), 'i') };
  if (province && province !== 'Tất cả') query.province = { $regex: new RegExp(escapeRegex(province), 'i') };
  if (sport && sport !== 'Tất cả') query.sports = { $regex: new RegExp(escapeRegex(sport), 'i') };

  if (keyword && keyword.trim()) {
    const kwRegex = new RegExp(escapeRegex(keyword.trim()), 'i');
    query.$or = [
      { name: kwRegex },
      { detailed_address: kwRegex },
      { province: kwRegex },
      { description: kwRegex },
      { sports: kwRegex },
    ];
  }

  const hasGeoFilter =
    lat !== undefined && lat !== '' && lng !== undefined && lng !== '' && (maxDistanceKm || sortByDistance === 'true' || sortByDistance === true);

  if (hasGeoFilter) {
    const allMatched = await Venue.find(query).select('-business_license_url').sort({ createdAt: -1 });
    let enriched = allMatched.map((v) => enrichVenueWithGeo(v, lat, lng));

    if (maxDistanceKm && !Number.isNaN(Number(maxDistanceKm)) && Number(maxDistanceKm) > 0) {
      const maxDist = Number(maxDistanceKm);
      enriched = enriched.filter((v) => v.distanceKm !== null && v.distanceKm <= maxDist);
    }

    if (sortByDistance === 'true' || sortByDistance === true) {
      enriched.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }

    const totalFiltered = enriched.length;
    const skip = (Number(page) - 1) * Number(limit);
    const paged = enriched.slice(skip, skip + Number(limit));

    return {
      venues: paged,
      pagination: {
        total: totalFiltered,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(totalFiltered / Number(limit)) || 1,
      },
    };
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [venues, total] = await Promise.all([
    Venue.find(query).select('-business_license_url').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Venue.countDocuments(query),
  ]);

  const enrichedVenues = venues.map((v) => enrichVenueWithGeo(v, lat, lng));

  return {
    venues: enrichedVenues,
    pagination: { total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) },
  };
};

const getVenueById = async (idOrSlug) => {
  let venue = null;
  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    venue = await Venue.findById(idOrSlug);
  }
  if (!venue) {
    venue = await Venue.findOne({ slug: idOrSlug });
  }
  if (!venue) {
    const error = new Error('Không tìm thấy cơ sở');
    error.statusCode = 404;
    throw error;
  }
  // Nếu venue chưa có slug (dữ liệu cũ), tự động sinh và lưu slug
  if (!venue.slug) {
    venue.slug = await generateUniqueSlug(Venue, venue.name, venue._id);
    await venue.save();
  }
  return venue;
};

/**
 * Tự động tạo slug cho các cơ sở cũ chưa có slug trong database
 */
const backfillVenueSlugs = async () => {
  try {
    const venuesWithoutSlug = await Venue.find({
      $or: [{ slug: { $exists: false } }, { slug: null }, { slug: '' }],
    });
    for (const v of venuesWithoutSlug) {
      v.slug = await generateUniqueSlug(Venue, v.name, v._id);
      await v.save();
    }
    if (venuesWithoutSlug.length > 0) {
      console.log(`[Database] Đã cập nhật slug tự động cho ${venuesWithoutSlug.length} cơ sở.`);
    }
  } catch (err) {
    console.error('[Database] Lỗi khi tạo slug cho venues:', err);
  }
};

/**
 * Lấy tất cả venue thuộc về 1 owner (mọi status: pending/approved/rejected)
 * — dùng cho Dashboard của Owner, khác với searchVenues() chỉ trả venue đã duyệt.
 */
const getVenuesByOwner = async (ownerId, { includeLicense = false } = {}) => {
  const query = Venue.find({ owner_id: ownerId }).sort({ createdAt: -1 });
  if (!includeLicense) query.select('-business_license_url');
  return query;
};

/**
 * Owner sửa venue. Nếu sửa các field quan trọng (name, address), có thể cân nhắc
 * đưa status về 'pending' để admin duyệt lại — ở đây giữ đơn giản, không tự reset status.
 */
const updateVenue = async (venue, updates) => {
  const legalIdentityFields = ['name', 'detailed_address', 'region', 'province', 'business_license_url'];
  const wasApproved = venue.status === 'approved';
  const changedLegalFields = legalIdentityFields.filter((field) => {
    if (updates[field] === undefined) return false;
    return String(updates[field] || '').trim() !== String(venue[field] || '').trim();
  });

  const allowedFields = [
    'name',
    'description',
    'detailed_address',
    'region',
    'province',
    'latitude',
    'longitude',
    'images',
    'business_license_url',
    'price_per_hour',
    'court_count',
    'quick_updates',
    'sports',
    'amenities',
    'open_time',
    'close_time',
    'isArchived',
  ];
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) venue[field] = updates[field];
  });

  if (wasApproved && changedLegalFields.length > 0) {
    venue.status = 'pending';
  }

  await venue.save();
  await ensureCourts(venue);

  if (wasApproved && changedLegalFields.length > 0) {
    const existingPendingReq = await OwnerRequest.findOne({
      user_id: venue.owner_id,
      type: 'venue_registration',
      'payload.venueId': venue._id,
      status: 'pending',
    });
    const reApprovalRequest =
      existingPendingReq ||
      (await OwnerRequest.create({
        user_id: venue.owner_id,
        type: 'venue_registration',
        title: 'Hậu kiểm thay đổi pháp lý/địa điểm cơ sở',
        description: `Cơ sở "${venue.name}" thay đổi trường cốt lõi (${changedLegalFields.join(', ')}) cần Admin hậu kiểm lại.`,
        payload: { venueId: venue._id },
        status: 'pending',
      }));
    venue._reApprovalRequest = reApprovalRequest;
  }

  return venue;
};

const deleteVenue = async (venue) => {
  const hasAnyBooking = await Booking.exists({
    venue_id: venue._id,
  });
  if (hasAnyBooking) {
    const error = new Error(
      'Không thể xóa cứng cơ sở sân đã có đơn đặt lịch hoặc lịch sử kế toán. Vui lòng chuyển cơ sở sang chế độ "Tạm ngưng hoạt động" để bảo toàn dữ liệu đối soát.'
    );
    error.statusCode = HTTP_STATUS.CONFLICT;
    throw error;
  }

  await Promise.all([
    Court.deleteMany({ venue_id: venue._id }),
    Rating.deleteMany({ venue_id: venue._id }),
    OwnerRequest.deleteMany({ $or: [{ 'payload.venueId': venue._id }, { 'payload.venue_id': venue._id }] }),
  ]);
  await venue.deleteOne();
};

/**
 * Admin duyệt hoặc từ chối venue.
 */
const reviewVenue = async (venueId, status) => {
  if (!['approved', 'rejected'].includes(status)) {
    const error = new Error("status phải là 'approved' hoặc 'rejected'");
    error.statusCode = 400;
    throw error;
  }
  const venue = await getVenueById(venueId);
  venue.status = status;
  await venue.save();
  return venue;
};

/**
 * Danh sách venue đang chờ duyệt — dành cho Admin.
 */
const listPendingVenues = async () => {
  return Venue.find({ status: 'pending' }).sort({ createdAt: 1 });
};

module.exports = {
  createVenue,
  searchVenues,
  getVenueById,
  getVenuesByOwner,
  updateVenue,
  deleteVenue,
  reviewVenue,
  listPendingVenues,
  backfillVenueSlugs,
};
