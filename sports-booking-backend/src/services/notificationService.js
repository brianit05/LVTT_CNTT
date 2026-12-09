const Notification = require('../models/Notification');

let io = null;

// Đặt io instance khi server khởi tạo
const setIO = (ioInstance) => {
  io = ioInstance;
};

const getIO = () => io;

// Tạo notification và emit realtime
const createNotification = async (data) => {
  try {
    const rawUserId = data.user_id?._id || data.user_id || data.userId || null;
    const targetUserId = rawUserId ? rawUserId.toString() : null;

    const notification = await Notification.create({
      user_id: targetUserId,
      type: data.type,
      title: data.title,
      message: data.message,
      targetId: data.targetId,
      targetUrl: data.targetUrl,
      actorId: data.actorId,
      actorName: data.actorName,
      metadata: data.metadata || {},
    });

    // Emit realtime nếu có io
    if (io) {
      if (targetUserId) {
        io.to(`user_${targetUserId}`).emit('new_notification', notification);
      } else {
        io.to('admin_notifications').emit('new_notification', notification);
      }
    }

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

// Build query filter for user/admin
const buildUserFilter = (userId, isAdmin = false) => {
  if (isAdmin && !userId) {
    return { user_id: null };
  }
  if (!userId) {
    return { user_id: null };
  }
  if (isAdmin) {
    return { $or: [{ user_id: userId }, { user_id: null }] };
  }
  return { user_id: userId };
};

// Lấy notifications
const getNotifications = async (userId, isAdmin = false, skip = 0, limit = 50) => {
  try {
    const query = buildUserFilter(userId, isAdmin);

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Notification.countDocuments(query);

    return {
      notifications,
      total,
      skip,
      limit,
    };
  } catch (error) {
    console.error('Error fetching notifications:', error);
    throw error;
  }
};

// Lấy notifications chưa đọc
const getUnreadNotifications = async (userId, isAdmin = false) => {
  try {
    const query = { ...buildUserFilter(userId, isAdmin), isRead: false };

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .lean();

    return notifications;
  } catch (error) {
    console.error('Error fetching unread notifications:', error);
    throw error;
  }
};

// Đánh dấu notification đã đọc (có kiểm tra quyền sở hữu chống IDOR)
const markAsRead = async (notificationId, userId, isAdmin = false) => {
  try {
    const filter = { _id: notificationId, ...buildUserFilter(userId, isAdmin) };
    const notification = await Notification.findOneAndUpdate(
      filter,
      { isRead: true },
      { new: true }
    );

    return notification;
  } catch (error) {
    console.error('Error marking notification as read:', error);
    throw error;
  }
};

// Đánh dấu tất cả notifications đã đọc
const markAllAsRead = async (userId, isAdmin = false) => {
  try {
    const query = { ...buildUserFilter(userId, isAdmin), isRead: false };
    const result = await Notification.updateMany(query, { isRead: true });
    return result;
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    throw error;
  }
};

// Đếm notifications chưa đọc
const countUnreadNotifications = async (userId, isAdmin = false) => {
  try {
    const query = { ...buildUserFilter(userId, isAdmin), isRead: false };
    const count = await Notification.countDocuments(query);
    return count;
  } catch (error) {
    console.error('Error counting unread notifications:', error);
    throw error;
  }
};

// Xóa notification (có kiểm tra quyền sở hữu chống IDOR)
const deleteNotification = async (notificationId, userId, isAdmin = false) => {
  try {
    const filter = { _id: notificationId, ...buildUserFilter(userId, isAdmin) };
    const notification = await Notification.findOneAndDelete(filter);
    return notification;
  } catch (error) {
    console.error('Error deleting notification:', error);
    throw error;
  }
};

// Đánh dấu các thông báo liên quan của Admin là đã đọc theo targetId/metadata
const markAdminNotificationsAsReadByTarget = async (targetIds) => {
  try {
    if (!targetIds) return;
    const rawIds = Array.isArray(targetIds) ? targetIds : [targetIds];
    const ids = rawIds.filter(Boolean).map((id) => (id.toString ? id.toString() : id));
    if (!ids.length) return;

    const query = {
      user_id: null,
      isRead: false,
      $or: [
        { targetId: { $in: ids } },
        { 'metadata.requestId': { $in: ids } },
        { 'metadata.venueId': { $in: ids } },
        { 'metadata.postId': { $in: ids } },
        { 'metadata.ratingId': { $in: ids } },
        { 'metadata.bookingId': { $in: ids } },
      ],
    };

    const res = await Notification.updateMany(query, { isRead: true });
    if (res.modifiedCount > 0 && io) {
      io.to('admin_notifications').emit('notifications_read', { targetIds: ids });
    }
  } catch (error) {
    console.error('Error marking admin notifications by target:', error);
  }
};

module.exports = {
  setIO,
  getIO,
  createNotification,
  getNotifications,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  countUnreadNotifications,
  deleteNotification,
  markAdminNotificationsAsReadByTarget,
};
