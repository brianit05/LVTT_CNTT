const express = require('express');
const { body } = require('express-validator');
const ownerRequestController = require('../controllers/ownerRequestController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validateMiddleware');
const { ROLES } = require('../constants');

const router = express.Router();

const createRequestValidation = [
  body('type').isIn(['become_owner', 'venue_registration']).withMessage('Loại yêu cầu không hợp lệ'),
  body('title').optional().trim(),
  body('description')
    .optional()
    .trim(),
  body('description')
    .if(body('type').equals('become_owner'))
    .notEmpty()
    .withMessage('Vui lòng nhập thông tin giới thiệu và kinh nghiệm quản lý sân'),
];

const reviewRequestValidation = [
  body('status').isIn(['approved', 'rejected']).withMessage("status phải là 'approved' hoặc 'rejected'"),
  body('note').optional().isString().trim(),
  body('reason').optional().isString().trim(),
];

router.get('/mine', protect, ownerRequestController.getMyRequests);
router.post('/', protect, validate(createRequestValidation), ownerRequestController.createRequest);
router.get('/', protect, authorize(ROLES.ADMIN), ownerRequestController.listRequests);
router.patch('/:id/review', protect, authorize(ROLES.ADMIN), validate(reviewRequestValidation), ownerRequestController.reviewRequest);

module.exports = router;
