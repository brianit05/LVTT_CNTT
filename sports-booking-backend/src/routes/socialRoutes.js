const express = require('express');
const { body } = require('express-validator');
const c = require('../controllers/socialController');
const { protect, optionalProtect } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validateMiddleware');

const router = express.Router();

const reviewFriendValidation = [
  body('status').isIn(['accepted', 'rejected']).withMessage("status phải là 'accepted' hoặc 'rejected'"),
];

const sendMessageValidation = [
  body('content').optional().trim().isLength({ max: 1000 }).withMessage('Tin nhắn tối đa 1000 ký tự'),
  body('image_url').optional().isString().trim(),
];

router.get('/users/:id', optionalProtect, c.getUser);
router.post('/friends/:id', protect, c.requestFriend);
router.get('/friends', protect, c.listFriends);
router.patch('/friends/:friendshipId', protect, validate(reviewFriendValidation), c.reviewFriend);
router.get('/messages/:userId', protect, c.messages);
router.post('/messages/:userId', protect, validate(sendMessageValidation), c.sendMessage);

module.exports = router;
