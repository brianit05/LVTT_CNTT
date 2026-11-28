const crypto = require('crypto');
const User = require('../models/User');
const Profile = require('../models/Profile');
const PasswordReset = require('../models/PasswordReset');
const generateToken = require('../utils/generateToken');
const { sendPasswordResetOtpEmail } = require('../utils/emailService');

/**
 * Đăng ký người dùng mới.
 * Lưu ý bảo mật: KHÔNG cho phép người dùng tự đăng ký role 'admin'
 * qua API public. Role 'admin' chỉ được gán thủ công trong DB
 * hoặc bởi một admin khác qua route riêng (không nằm trong scope này).
 */
const registerUser = async ({ name, email, password, phone, role }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    const error = new Error('Email đã được sử dụng');
    error.statusCode = 409;
    throw error;
  }

  // Chỉ cho phép public tự chọn role 'player' hoặc 'owner'
  const safeRole = role === 'owner' ? 'owner' : 'player';

  const user = await User.create({ name, email, password, phone, role: safeRole });
  await Profile.create({
    user_id: user._id,
    full_name: user.name,
    phone: user.phone || '',
    role: safeRole,
    permissions: safeRole === 'admin' ? ['manage_users', 'manage_venues'] : safeRole === 'owner' ? ['manage_venues'] : [],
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
    user.phone = profileData.phone;
    profile.phone = profileData.phone;
  }
  if (profileData.avatar !== undefined) {
    user.avatar = profileData.avatar;
    profile.avatar = profileData.avatar;
  }
  if (profileData.birth_year !== undefined) profile.birth_year = profileData.birth_year;
  if (profileData.gender !== undefined) profile.gender = profileData.gender;
  if (profileData.address !== undefined) profile.address = profileData.address;
  if (profileData.interests !== undefined) profile.interests = profileData.interests;
  if (profileData.role !== undefined) {
    profile.role = profileData.role;
    user.role = profileData.role;
  }
  if (profileData.permissions !== undefined) profile.permissions = profileData.permissions;

  await user.save();
  await profile.save();

  return {
    user,
    profile,
  };
};

const getPublicStats = async () => {
  const Venue = require('../models/Venue');
  const Booking = require('../models/Booking');
  const Rating = require('../models/Rating');

  const [userCount, venueCount, bookingCount, ratings] = await Promise.all([
    User.countDocuments({ isActive: true }),
    Venue.countDocuments({ status: 'approved' }),
    Booking.countDocuments({ status: { $ne: 'cancelled' } }),
    Rating.find({ status: 'approved' }).select('score'),
  ]);

  let satisfactionRate = '99.8%';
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

  // Tạo mã OTP 6 số ngẫu nhiên
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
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
  updateUserProfile,
  getPublicStats,
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithToken,
  changePassword,
};
