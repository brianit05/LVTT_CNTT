const adminService = require('../services/adminService');
const ownerRequestService = require('../services/ownerRequestService');

const getDashboard = async (req, res, next) => {
  try {
    const data = await adminService.getDashboardData();
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getUsers = async (req, res, next) => {
  try {
    const users = await adminService.getUsers();
    res.status(200).json({
      success: true,
      data: { users },
    });
  } catch (error) {
    next(error);
  }
};

const getUserDetail = async (req, res, next) => {
  try {
    const user = await adminService.getUserDetail(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }
    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

const getOwners = async (req, res, next) => {
  try {
    const owners = await adminService.getOwners();
    res.status(200).json({
      success: true,
      data: { owners },
    });
  } catch (error) {
    next(error);
  }
};

const getOwnerDetail = async (req, res, next) => {
  try {
    const owner = await adminService.getOwnerDetail(req.params.id);
    if (!owner) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy chủ sân' });
    }
    res.status(200).json({
      success: true,
      data: { owner },
    });
  } catch (error) {
    next(error);
  }
};

const getVenuesAdmin = async (req, res, next) => {
  try {
    const venues = await adminService.getVenues();
    res.status(200).json({
      success: true,
      data: { venues },
    });
  } catch (error) {
    next(error);
  }
};

const getVenueDetail = async (req, res, next) => {
  try {
    const venue = await adminService.getVenueDetail(req.params.id);
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sân' });
    }
    res.status(200).json({
      success: true,
      data: { venue },
    });
  } catch (error) {
    next(error);
  }
};

// Bookings
const getBookings = async (req, res, next) => {
  try {
    const bookings = await adminService.getBookings();
    res.status(200).json({
      success: true,
      data: { bookings },
    });
  } catch (error) {
    next(error);
  }
};

const getBookingDetail = async (req, res, next) => {
  try {
    const booking = await adminService.getBookingDetail(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đặt sân' });
    }
    res.status(200).json({
      success: true,
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
};

const updateBookingStatus = async (req, res, next) => {
  try {
    const { status, cancel_reason } = req.body;
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái đơn không hợp lệ' });
    }

    const booking = await adminService.updateBookingStatus(req.params.id, status, cancel_reason, req.user);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đặt sân' });
    }

    res.status(200).json({
      success: true,
      message: `Đã cập nhật trạng thái đơn thành ${status}`,
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
};

const getRequests = async (req, res, next) => {
  try {
    const requests = await adminService.getRequests();
    res.status(200).json({
      success: true,
      data: { requests },
    });
  } catch (error) {
    next(error);
  }
};

const getRequestDetail = async (req, res, next) => {
  try {
    const request = await adminService.getRequestDetail(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu' });
    }
    res.status(200).json({
      success: true,
      data: { request },
    });
  } catch (error) {
    next(error);
  }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await adminService.toggleUserStatus(req.params.id, req.body.isActive, req.user);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }
    res.status(200).json({
      success: true,
      message: user.isActive ? 'Đã mở khóa tài khoản thành công' : 'Đã khóa tài khoản thành công',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

const handleOwnerDebtAction = async (req, res, next) => {
  try {
    const { action, reason } = req.body;
    const result = await adminService.handleOwnerDebtAction(req.params.id, action, reason || '', req.user);
    res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

const resolveBookingDispute = async (req, res, next) => {
  try {
    const { resolution, note } = req.body;
    const booking = await adminService.resolveBookingDispute(req.params.id, resolution, note || '', req.user);
    res.status(200).json({
      success: true,
      message:
        resolution === 'refund'
          ? 'Đã chấp thuận khiếu nại, hủy đơn và xác nhận hoàn tiền cọc cho khách hàng.'
          : 'Đã từ chối khiếu nại và gửi thông báo phản hồi.',
      data: { booking },
    });
  } catch (err) {
    next(err);
  }
};

const getSystemSettings = async (req, res, next) => {
  try {
    const settings = await adminService.getSystemSettings();
    res.status(200).json({ success: true, data: { settings } });
  } catch (err) {
    next(err);
  }
};

const updateSystemSettings = async (req, res, next) => {
  try {
    const settings = await adminService.updateSystemSettings(req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Đã cập nhật cấu hình tham số sàn PlayNEX thành công!',
      data: { settings },
    });
  } catch (err) {
    next(err);
  }
};

const getAuditLogs = async (req, res, next) => {
  try {
    const logs = await adminService.getAuditLogs({
      limit: req.query.limit || 60,
      targetType: req.query.targetType || 'all',
    });
    res.status(200).json({ success: true, data: { logs } });
  } catch (err) {
    next(err);
  }
};

const updateVenueStatus = async (req, res, next) => {
  try {
    const { status, reason, note } = req.body;
    if (!['pending', 'approved', 'rejected', 'locked'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái sân không hợp lệ' });
    }

    const venue = await adminService.updateVenueStatus(req.params.id, status, req.user, reason || note || '');
    if (!venue) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sân' });
    }

    res.status(200).json({
      success: true,
      message: `Đã cập nhật trạng thái sân thành ${status}`,
      data: { venue },
    });
  } catch (error) {
    next(error);
  }
};

const reviewRequest = async (req, res, next) => {
  try {
    const note = req.body.note || req.body.reason || '';
    const request = await ownerRequestService.reviewRequest(req.params.id, req.user._id, req.body.status, note);
    await adminService.recordRequestReviewAudit(request, req.body.status, note, req.user);
    res.status(200).json({
      success: true,
      message: req.body.status === 'approved' ? 'Đã phê duyệt yêu cầu thành công' : 'Đã từ chối yêu cầu',
      data: { request },
    });
  } catch (err) {
    next(err);
  }
};

const getCommentsAdmin = async (req, res, next) => {
  try {
    const comments = await adminService.getComments(req.query.search || '');
    res.status(200).json({
      success: true,
      data: { comments },
    });
  } catch (error) {
    next(error);
  }
};

const deleteCommentAdmin = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const comment = await adminService.deleteCommentAdmin(req.params.id, reason, req.user);
    res.status(200).json({
      success: true,
      message: 'Đã xóa bình luận thành công',
      data: { comment },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboard,
  getUsers,
  getUserDetail,
  getOwners,
  getOwnerDetail,
  handleOwnerDebtAction,
  getVenuesAdmin,
  getVenueDetail,
  getBookings,
  getBookingDetail,
  updateBookingStatus,
  resolveBookingDispute,
  getRequests,
  getRequestDetail,
  toggleUserStatus,
  updateVenueStatus,
  reviewRequest,
  getCommentsAdmin,
  deleteCommentAdmin,
  getSystemSettings,
  updateSystemSettings,
  getAuditLogs,
};
