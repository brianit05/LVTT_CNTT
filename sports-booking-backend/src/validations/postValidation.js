const { body } = require('express-validator');

const SPORT_TYPES = ['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'other'];

const createPostValidation = [
  body('title').trim().notEmpty().withMessage('Vui lòng nhập tiêu đề bài đăng').isLength({ max: 120 }),
  body('content').trim().notEmpty().withMessage('Nội dung bài đăng không được để trống').isLength({ max: 1000 }),
  body('sport_type').isIn(SPORT_TYPES).withMessage('Môn thể thao không hợp lệ'),
  body('region').optional().trim(),
  body('province').trim().notEmpty().withMessage('Vui lòng chọn tỉnh/thành phố'),
  body('time').isISO8601().withMessage('Thời gian bắt đầu không hợp lệ'),
  body('end_time').isISO8601().withMessage('Thời gian kết thúc không hợp lệ'),
  body('level').optional().isIn(['beginner', 'intermediate', 'advanced', 'any']),
  body('venue_id').optional({ values: 'falsy' }).isMongoId().withMessage('venue_id không hợp lệ'),
  body('booking_id').optional({ values: 'falsy' }).isMongoId().withMessage('booking_id không hợp lệ'),
  body('estimated_share_per_person').optional({ values: 'falsy' }).isFloat({ min: 0 }),
  body('location_text').optional().trim().isLength({ max: 200 }),
  body('expected_players').isInt({ min: 1 }).withMessage('Số lượng người chơi cần tuyển phải >= 1'),
];

const updatePostValidation = [
  body('title').optional().trim().notEmpty().isLength({ max: 120 }),
  body('content').optional().trim().notEmpty().isLength({ max: 1000 }),
  body('sport_type').optional().isIn(SPORT_TYPES),
  body('region').optional().trim(),
  body('province').optional().trim().notEmpty(),
  body('time').optional().isISO8601(),
  body('end_time').optional().isISO8601(),
  body('level').optional().isIn(['beginner', 'intermediate', 'advanced', 'any']),
  body('venue_id').optional({ values: 'falsy' }).isMongoId(),
  body('estimated_share_per_person').optional({ values: 'falsy' }).isFloat({ min: 0 }),
  body('location_text').optional().trim().isLength({ max: 200 }),
  body('expected_players').optional().isInt({ min: 1 }),
  body('status').optional().isIn(['open', 'closed']),
];

const commentValidation = [
  body('content').trim().notEmpty().withMessage('Nội dung bình luận không được để trống').isLength({ max: 500 }),
];

const reviewJoinValidation = [
  body('status').isIn(['accepted', 'rejected']).withMessage("status phải là 'accepted' hoặc 'rejected'"),
];

module.exports = {
  createPostValidation,
  updatePostValidation,
  commentValidation,
  reviewJoinValidation,
};
