const express = require('express');
const { protect, authorize } = require('../middlewares/authMiddleware');
const notificationController = require('../controllers/notificationController');

const router = express.Router();

router.use(protect);

router.get('/', notificationController.getNotifications);

router.get('/unread', notificationController.getUnreadNotifications);

router.get('/unread/count', notificationController.countUnread);

router.put('/:id/read', notificationController.markAsRead);

router.put('/mark-all-read', notificationController.markAllAsRead);

router.delete('/:id', notificationController.deleteNotification);

module.exports = router;
