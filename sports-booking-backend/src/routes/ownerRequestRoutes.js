const express = require('express');
const { body } = require('express-validator');
const ownerRequestController = require('../controllers/ownerRequestController');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

const createRequestValidation = [
  body('type').isIn(['become_owner', 'venue_registration']).withMessage('Loại yêu cầu không hợp lệ'),
  body('title').optional().trim(),
  body('description').optional().trim(),
];

router.post('/', protect, createRequestValidation, ownerRequestController.createRequest);
router.get('/', protect, authorize('admin'), ownerRequestController.listRequests);
router.patch('/:id/review', protect, authorize('admin'), body('status').isIn(['approved', 'rejected']).withMessage('status không hợp lệ'), ownerRequestController.reviewRequest);

module.exports = router;
