const express = require('express');
const { body } = require('express-validator');
const c = require('../controllers/socialController');
const { protect, optionalProtect } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/users/:id', optionalProtect, c.getUser);
router.post('/friends/:id', protect, c.requestFriend);
router.get('/friends', protect, c.listFriends);
router.patch('/friends/:friendshipId', protect, body('status').isIn(['accepted', 'rejected']), c.reviewFriend);
router.get('/messages/:userId', protect, c.messages);
router.post('/messages/:userId', protect, body('content').optional().trim().isLength({ max: 1000 }), body('image_url').optional().isString(), c.sendMessage);

module.exports = router;

