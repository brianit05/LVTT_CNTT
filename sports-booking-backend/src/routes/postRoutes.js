const express = require('express');
const postController = require('../controllers/postController');
const { protect, optionalProtect } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validateMiddleware');
const {
  createPostValidation,
  updatePostValidation,
  commentValidation,
  reviewJoinValidation,
} = require('../validations/postValidation');

const router = express.Router();

router.get('/', optionalProtect, postController.listPosts);
router.get('/:id', optionalProtect, postController.getPost);
router.get('/:id/comments', postController.listComments);

router.post('/', protect, validate(createPostValidation), postController.createPost);
router.post('/:id/report', protect, postController.reportPost);
router.post('/:id/join', protect, postController.requestJoin);
router.get('/:id/join-requests', protect, postController.getJoinRequests);
router.patch('/:id/join-requests/:requestId', protect, validate(reviewJoinValidation), postController.reviewJoinRequest);
router.put('/:id', protect, validate(updatePostValidation), postController.updatePost);
router.delete('/:id', protect, postController.deletePost);
router.post('/:id/comments', protect, validate(commentValidation), postController.addComment);
router.delete('/comments/:commentId', protect, postController.deleteComment);

module.exports = router;
