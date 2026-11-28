const express = require('express');
const { protect, authorize } = require('../middlewares/authMiddleware');
const notificationController = require('../controllers/notificationController');

const router = express.Router();

// Tất cả routes yêu cầu auth
router.use(protect);

// GET /api/notifications - Lấy tất cả notifications
router.get('/', notificationController.getNotifications);

// GET /api/notifications/unread - Lấy notifications chưa đọc
router.get('/unread', notificationController.getUnreadNotifications);

// GET /api/notifications/unread/count - Đếm notifications chưa đọc
router.get('/unread/count', notificationController.countUnread);

// PUT /api/notifications/:id/read - Đánh dấu đã đọc
router.put('/:id/read', notificationController.markAsRead);

// PUT /api/notifications/mark-all-read - Đánh dấu tất cả đã đọc
router.put('/mark-all-read', notificationController.markAllAsRead);

// DELETE /api/notifications/:id - Xóa notification
router.delete('/:id', notificationController.deleteNotification);

module.exports = router;
