const express = require('express');
const { protect, authorize } = require('../middlewares/authMiddleware');
const {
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
} = require('../controllers/adminController');
const { getPendingPosts, getPostDetail, approvePost, rejectPost, dismissPostReports, deletePost } = require('../controllers/adminPostController');
const { getPendingRatings, approveRating, getRatings } = require('../controllers/ratingController');

const router = express.Router();

router.get('/dashboard', protect, authorize('admin'), getDashboard);

router.get('/users', protect, authorize('admin'), getUsers);
router.get('/users/:id', protect, authorize('admin'), getUserDetail);
router.patch('/users/:id/status', protect, authorize('admin'), toggleUserStatus);
router.get('/owners', protect, authorize('admin'), getOwners);
router.get('/owners/:id', protect, authorize('admin'), getOwnerDetail);
router.post('/owners/:id/debt-action', protect, authorize('admin'), handleOwnerDebtAction);

router.get('/venues', protect, authorize('admin'), getVenuesAdmin);
router.get('/venues/:id', protect, authorize('admin'), getVenueDetail);
router.patch('/venues/:id/status', protect, authorize('admin'), updateVenueStatus);

router.get('/bookings', protect, authorize('admin'), getBookings);
router.get('/bookings/:id', protect, authorize('admin'), getBookingDetail);
router.patch('/bookings/:id/status', protect, authorize('admin'), updateBookingStatus);
router.patch('/bookings/:id/resolve-dispute', protect, authorize('admin'), resolveBookingDispute);

router.get('/requests', protect, authorize('admin'), getRequests);
router.get('/requests/:id', protect, authorize('admin'), getRequestDetail);
router.patch('/requests/:id/review', protect, authorize('admin'), reviewRequest);

router.get('/posts', protect, authorize('admin'), getPendingPosts);
router.get('/posts/:id', protect, authorize('admin'), getPostDetail);
router.put('/posts/:id/approve', protect, authorize('admin'), approvePost);
router.put('/posts/:id/reject', protect, authorize('admin'), rejectPost);
router.put('/posts/:id/dismiss-reports', protect, authorize('admin'), dismissPostReports);
router.delete('/posts/:id', protect, authorize('admin'), deletePost);

router.get('/ratings/pending', protect, authorize('admin'), getPendingRatings);
router.get('/ratings', protect, authorize('admin'), getRatings);
router.put('/ratings/:id/approve', protect, authorize('admin'), approveRating);

router.get('/comments', protect, authorize('admin'), getCommentsAdmin);
router.delete('/comments/:id', protect, authorize('admin'), deleteCommentAdmin);

router.get('/settings', protect, authorize('admin'), getSystemSettings);
router.put('/settings', protect, authorize('admin'), updateSystemSettings);
router.get('/audit-logs', protect, authorize('admin'), getAuditLogs);

module.exports = router;
