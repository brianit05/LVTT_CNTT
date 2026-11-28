const { body } = require('express-validator');

const createPostValidation = [
  body('content').trim().notEmpty().withMessage('Nội dung bài viết không được để trống'),
];

module.exports = {
  createPostValidation,
};
