const notificationService = require('../services/notificationService');

// Lấy tất cả notifications
const getNotifications = async (req, res, next) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const userId = req.user._id;
    const isAdmin = req.user.role === 'admin';

    const result = await notificationService.getNotifications(userId, isAdmin, skip, Number(limit));

    res.status(200).json({
      success: true,
      data: result.notifications,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// Lấy notifications chưa đọc
const getUnreadNotifications = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const isAdmin = req.user.role === 'admin';

    const notifications = await notificationService.getUnreadNotifications(userId, isAdmin);

    res.status(200).json({
      success: true,
      data: notifications,
      count: notifications.length,
    });
  } catch (error) {
    next(error);
  }
};

// Đánh dấu notification là đã đọc
const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'admin';

    const notification = await notificationService.markAsRead(id, req.user._id, isAdmin);
    if (!notification) {
      const error = new Error('Không tìm thấy thông báo hoặc bạn không có quyền truy cập');
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: 'Đánh dấu thông báo đã đọc thành công',
      data: notification,
    });
  } catch (error) {
    next(error);
  }
};

// Đánh dấu tất cả notifications là đã đọc
const markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const isAdmin = req.user.role === 'admin';

    const result = await notificationService.markAllAsRead(userId, isAdmin);

    res.status(200).json({
      success: true,
      message: 'Đánh dấu tất cả thông báo đã đọc thành công',
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    next(error);
  }
};

// Đếm notifications chưa đọc
const countUnread = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const isAdmin = req.user.role === 'admin';

    const count = await notificationService.countUnreadNotifications(userId, isAdmin);

    res.status(200).json({
      success: true,
      unreadCount: count,
    });
  } catch (error) {
    next(error);
  }
};

// Xóa notification
const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'admin';

    const notification = await notificationService.deleteNotification(id, req.user._id, isAdmin);

    if (!notification) {
      const error = new Error('Không tìm thấy thông báo hoặc bạn không có quyền xóa');
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: 'Xóa thông báo thành công',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  countUnread,
  deleteNotification,
};
