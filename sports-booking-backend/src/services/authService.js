const crypto = require('crypto');
const User = require('../models/User');
const Profile = require('../models/Profile');
const PasswordReset = require('../models/PasswordReset');
const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const Rating = require('../models/Rating');
const Post = require('../models/Post');
const { ROLES, HTTP_STATUS } = require('../constants');
const generateToken = require('../utils/generateToken');
const { sendPasswordResetOtpEmail } = require('../utils/emailService');
const { evaluatePlayerMembership, evaluateOwnerMembership } = require('./reputationService');

/**
 * Đăng ký người dùng mới.
 * Bảo mật RBAC: Mọi tài khoản đăng ký mới qua API public đều mặc định là 'player'.
 * Muốn nâng cấp lên 'owner' phải gửi hồ sơ qua OwnerRequest để Admin phê duyệt.
 */
const registerUser = async ({ name, email, password, phone }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    const error = new Error('Email đã được sử dụng');
    error.statusCode = HTTP_STATUS.CONFLICT;
    throw error;
  }

  const safeRole = ROLES.PLAYER;

  const user = await User.create({ name, email, password, phone, role: safeRole });
  await Profile.create({
    user_id: user._id,
    full_name: user.name,
    phone: user.phone || '',
    role: safeRole,
    permissions: [],
  });

  return {
    user,
    token: generateToken(user),
  };
};

/**
 * Đăng nhập: kiểm tra email + password, trả về token nếu hợp lệ.
 */
const loginUser = async ({ email, password }) => {
  // Cần .select('+password') vì schema đã set select:false cho field password
  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    const error = new Error('Email hoặc mật khẩu không đúng');
    error.statusCode = 401;
    throw error;
  }

  if (!user.isActive) {
    const error = new Error('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
    error.statusCode = 403;
    throw error;
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    const error = new Error('Email hoặc mật khẩu không đúng');
    error.statusCode = 401;
    throw error;
  }

  return {
    user,
    token: generateToken(user),
  };
};

const getUserProfile = async (userId) => {
  let profile = await Profile.findOne({ user_id: userId });

  if (!profile) {
    const user = await User.findById(userId);
    if (!user) {
      const error = new Error('Không tìm thấy người dùng');
      error.statusCode = 404;
      throw error;
    }

    profile = await Profile.create({
      user_id: userId,
      full_name: user.name,
      phone: user.phone || '',
      role: user.role,
      permissions: user.role === 'admin' ? ['manage_users', 'manage_venues'] : user.role === 'owner' ? ['manage_venues'] : [],
    });
  }

  return profile;
};

const getAccountReputationSummary = async (user) => {
  if (!user?._id) return { membershipTier: null, activityStats: null };

  const [postCount, userBookingsRaw, ratingCount, ownerVenues] = await Promise.all([
    Post.countDocuments({ user_id: user._id }),
    Booking.find({ user_id: user._id, is_walk_in: { $ne: true } })
      .select('_id group_id status dispute_status cancelled_by')
      .lean(),
    Rating.countDocuments({ user_id: user._id, status: 'approved' }),
    user.role === 'owner'
      ? Venue.find({ owner_id: user._id, status: 'approved' })
          .select('_id rating ratingCount')
          .lean()
      : Promise.resolve([]),
  ]);

  const seenGroups = new Map();
  for (const b of userBookingsRaw || []) {
    const key = b.group_id ? String(b.group_id) : String(b._id);
    if (!seenGroups.has(key)) {
      seenGroups.set(key, b);
    }
  }
  const distinctBookings = Array.from(seenGroups.values());
  const validBookingsCount = distinctBookings.filter((b) => b.status !== 'cancelled').length;
  const completedBookingCount = distinctBookings.filter((b) => b.status === 'completed').length;
  const cancelledBookingCount = distinctBookings.filter(
    (b) =>
      b.status === 'cancelled' &&
      b.dispute_status !== 'refunded' &&
      !['owner', 'admin'].includes(b.cancelled_by || '')
  ).length;

  let membershipTier = null;
  if (user.role === 'owner') {
    const ownerVenueIds = (ownerVenues || []).map((v) => v._id);
    const completedVenueBookings = ownerVenueIds.length
      ? await Booking.countDocuments({ venue_id: { $in: ownerVenueIds }, status: 'completed' })
      : 0;
    const ratedVenues = (ownerVenues || []).filter((v) => Number(v.ratingCount || 0) > 0);
    const avgRating = ratedVenues.length
      ? ratedVenues.reduce((sum, v) => sum + Number(v.rating || 0), 0) / ratedVenues.length
      : 0;
    membershipTier = evaluateOwnerMembership({
      approvedVenuesCount: (ownerVenues || []).length,
      completedVenueBookings,
      avgRating,
    });
  } else if (user.role === 'admin') {
    membershipTier = {
      status: 'system',
      type: 'admin',
      code: 'admin',
      badge: 'Quản trị viên',
      name: 'Quản trị viên Hệ thống PlayNEX',
      trustScore: 100,
      activityPoints: 0,
      nextThreshold: null,
      progressPercent: 100,
      description: 'Tài khoản vận hành và kiểm duyệt toàn hệ thống PlayNEX.',
    };
  } else {
    membershipTier = evaluatePlayerMembership({
      completedBookings: completedBookingCount,
      cancelledBookings: cancelledBookingCount,
      postsCount: postCount,
      ratingsCount: ratingCount,
    });
  }

  return {
    membershipTier,
    activityStats: {
      posts: postCount || 0,
      bookings: validBookingsCount || 0,
      completedBookings: completedBookingCount || 0,
      ratings: ratingCount || 0,
    },
  };
};

const updateUserProfile = async (userId, profileData) => {
  const user = await User.findById(userId);

  if (!user) {
    const error = new Error('Không tìm thấy người dùng');
    error.statusCode = 404;
    throw error;
  }

  let profile = await Profile.findOne({ user_id: userId });

  if (!profile) {
    profile = await Profile.create({ user_id: userId, role: user.role, permissions: user.role === 'admin' ? ['manage_users', 'manage_venues'] : user.role === 'owner' ? ['manage_venues'] : [] });
  }

  if (profileData.name !== undefined) {
    user.name = profileData.name;
    profile.full_name = profileData.name;
  }
  if (profileData.phone !== undefined) {
    const cleanPhone = String(profileData.phone || '').replace(/[\s.-]/g, '');
    user.phone = cleanPhone || undefined;
    profile.phone = cleanPhone;
  }
  if (profileData.avatar !== undefined) {
    user.avatar = profileData.avatar;
    profile.avatar = profileData.avatar;
  }
  if (profileData.birth_year !== undefined) {
    profile.birth_year =
      profileData.birth_year === '' || profileData.birth_year === null
        ? undefined
        : Number(profileData.birth_year);
  }
  if (profileData.gender !== undefined) {
    const genderMap = {
      Nam: 'male',
      Nữ: 'female',
      Khác: 'other',
      'Không tiết lộ': 'prefer_not_to_say',
    };
    profile.gender = genderMap[profileData.gender] || profileData.gender || 'prefer_not_to_say';
  }
  if (profileData.address !== undefined) profile.address = profileData.address;
  if (Array.isArray(profileData.interests)) {
    profile.interests = profileData.interests.map((s) => String(s).trim()).filter(Boolean);
  }
  // Bảo mật: Tuyệt đối KHÔNG cho phép cập nhật role hoặc permissions qua API cập nhật hồ sơ cá nhân

  await user.save();
  await profile.save();

  return {
    user,
    profile,
  };
};

const getPublicStats = async () => {
  const [userCount, venueCount, bookingCount, ratings] = await Promise.all([
    User.countDocuments({ isActive: true }),
    Venue.countDocuments({ status: 'approved' }),
    Booking.countDocuments({ status: { $ne: 'cancelled' } }),
    Rating.find({ status: 'approved' }).select('score').lean(),
  ]);

  let satisfactionRate = 'Chưa có đánh giá';
  if (ratings && ratings.length > 0) {
    const positive = ratings.filter((r) => r.score >= 4).length;
    satisfactionRate = `${((positive / ratings.length) * 100).toFixed(1)}%`;
  }

  // Get a sample active venue for live booking showcase card
  const sampleVenue = await Venue.findOne({ status: 'approved' }).select('name address detailed_address sports');

  return {
    usersCount: userCount,
    venuesCount: venueCount,
    bookingsCount: bookingCount,
    satisfactionRate,
    sampleVenue: sampleVenue
      ? {
          name: sampleVenue.name,
          sport: sampleVenue.sports?.[0] || 'Cầu lông',
          address: sampleVenue.detailed_address || sampleVenue.address || 'Hà Nội',
        }
      : null,
  };
};

/**
 * Gửi mã OTP xác nhận quên mật khẩu qua email
 */
const requestPasswordResetOtp = async ({ email }) => {
  const cleanEmail = (email || '').toLowerCase().trim();
  const user = await User.findOne({ email: cleanEmail });

  if (!user) {
    const error = new Error('Không tìm thấy tài khoản liên kết với địa chỉ email này');
    error.statusCode = 404;
    throw error;
  }

  if (!user.isActive) {
    const error = new Error('Tài khoản đã bị vô hiệu hóa hoặc tạm khóa. Vui lòng liên hệ quản trị viên.');
    error.statusCode = 403;
    throw error;
  }

  // Chống spam: Kiểm tra xem có OTP gửi trong vòng 60 giây trước không
  const recentReset = await PasswordReset.findOne({
    email: cleanEmail,
    createdAt: { $gte: new Date(Date.now() - 60 * 1000) },
  });

  if (recentReset) {
    const remainingSec = Math.ceil((60 * 1000 - (Date.now() - new Date(recentReset.createdAt).getTime())) / 1000);
    const error = new Error(`Vui lòng chờ ${remainingSec} giây trước khi yêu cầu gửi lại mã xác nhận.`);
    error.statusCode = 429;
    throw error;
  }

  // Xóa các OTP cũ của email này
  await PasswordReset.deleteMany({ email: cleanEmail });

  // Tạo mã OTP 6 số ngẫu nhiên an toàn mật mã học (CSPRNG)
  const otp = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // Có hiệu lực 5 phút

  await PasswordReset.create({
    email: cleanEmail,
    otp,
    expiresAt,
  });

  // Gửi email
  await sendPasswordResetOtpEmail(cleanEmail, otp, user.name);

  return {
    email: cleanEmail,
    message: 'Mã xác thực 6 chữ số đã được gửi tới email của bạn',
  };
};

/**
 * Xác thực mã OTP và cấp resetToken tạm thời
 */
const verifyPasswordResetOtp = async ({ email, otp }) => {
  const cleanEmail = (email || '').toLowerCase().trim();
  const cleanOtp = (otp || '').toString().trim();

  const resetRecord = await PasswordReset.findOne({
    email: cleanEmail,
    expiresAt: { $gt: new Date() },
  });

  if (!resetRecord) {
    const error = new Error('Mã xác thực đã hết hạn hoặc chưa được tạo. Vui lòng yêu cầu mã mới.');
    error.statusCode = 400;
    throw error;
  }

  if (resetRecord.attempts >= 5) {
    await PasswordReset.deleteOne({ _id: resetRecord._id });
    const error = new Error('Bạn đã nhập sai mã quá 5 lần. Vui lòng yêu cầu gửi lại mã mới.');
    error.statusCode = 400;
    throw error;
  }

  if (resetRecord.otp !== cleanOtp) {
    resetRecord.attempts += 1;
    await resetRecord.save();
    const remaining = 5 - resetRecord.attempts;
    const error = new Error(`Mã xác thực không chính xác. Bạn còn ${remaining} lần thử.`);
    error.statusCode = 400;
    throw error;
  }

  // Tạo token ngẫu nhiên an toàn cho bước đặt lại mật khẩu
  const resetToken = crypto.randomBytes(32).toString('hex');
  resetRecord.resetToken = resetToken;
  resetRecord.verified = true;
  resetRecord.expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 phút để nhập mật khẩu mới
  await resetRecord.save();

  return {
    resetToken,
    message: 'Xác thực OTP thành công',
  };
};

/**
 * Đặt lại mật khẩu mới với resetToken
 */
const resetPasswordWithToken = async ({ email, resetToken, newPassword }) => {
  const cleanEmail = (email || '').toLowerCase().trim();

  const resetRecord = await PasswordReset.findOne({
    email: cleanEmail,
    resetToken,
    verified: true,
    expiresAt: { $gt: new Date() },
  });

  if (!resetRecord) {
    const error = new Error('Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng thực hiện lại từ đầu.');
    error.statusCode = 400;
    throw error;
  }

  const user = await User.findOne({ email: cleanEmail });
  if (!user) {
    const error = new Error('Không tìm thấy tài khoản người dùng');
    error.statusCode = 404;
    throw error;
  }

  // Cập nhật mật khẩu mới (Mongoose pre-save hook sẽ tự hash bcrypt)
  user.password = newPassword;
  await user.save();

  // Xóa session reset password
  await PasswordReset.deleteMany({ email: cleanEmail });

  return {
    message: 'Đặt lại mật khẩu thành công. Bây giờ bạn có thể đăng nhập bằng mật khẩu mới.',
  };
};

/**
 * Đổi mật khẩu cho người dùng đã đăng nhập
 */
const changePassword = async ({ userId, currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    const error = new Error('Không tìm thấy người dùng');
    error.statusCode = 404;
    throw error;
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    const error = new Error('Mật khẩu hiện tại không chính xác');
    error.statusCode = 400;
    throw error;
  }

  if (currentPassword === newPassword) {
    const error = new Error('Mật khẩu mới không được trùng với mật khẩu hiện tại');
    error.statusCode = 400;
    throw error;
  }

  user.password = newPassword;
  await user.save();

  return {
    message: 'Đổi mật khẩu thành công',
  };
};

module.exports = {
  registerUser,
  loginUser,
  getUserProfile,
  getAccountReputationSummary,
  updateUserProfile,
  getPublicStats,
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithToken,
  changePassword,
};
