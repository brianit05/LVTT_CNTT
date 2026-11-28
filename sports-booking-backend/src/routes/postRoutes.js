const express = require('express');
const { body } = require('express-validator');
const postController = require('../controllers/postController');
const { protect, optionalProtect } = require('../middlewares/authMiddleware');

const router = express.Router();
const createPostValidation = [
  body('title').trim().notEmpty().isLength({ max: 120 }),
  body('content').trim().notEmpty().isLength({ max: 1000 }),
  body('sport_type').isIn(['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'other']),
  body('region').optional().trim(),
  body('province').trim().notEmpty().withMessage('Vui lòng chọn tỉnh/thành phố'),
  body('time').isISO8601(),
  body('end_time').isISO8601(),
  body('level').optional().isIn(['beginner', 'intermediate', 'advanced', 'any']),
  body('venue_id').optional({ values: 'falsy' }).isMongoId(),
  body('location_text').optional().trim().isLength({ max: 200 }),
  body('expected_players').isInt({ min: 1 }),
];
const commentValidation = [body('content').trim().notEmpty()];

router.get('/', optionalProtect, postController.listPosts);
router.get('/:id', postController.getPost);
router.get('/:id/comments', postController.listComments);

router.post('/', protect, createPostValidation, postController.createPost);
router.post('/:id/join', protect, postController.requestJoin);
router.get('/:id/join-requests', protect, postController.getJoinRequests);
router.patch('/:id/join-requests/:requestId', protect, body('status').isIn(['accepted', 'rejected']), postController.reviewJoinRequest);
router.put('/:id', protect, postController.updatePost);
router.delete('/:id', protect, postController.deletePost);
router.post('/:id/comments', protect, commentValidation, postController.addComment);
router.delete('/comments/:commentId', protect, postController.deleteComment);

module.exports = router;
