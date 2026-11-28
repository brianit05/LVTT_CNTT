const { body } = require('express-validator');

const registerValidation = [
  body('name').trim().notEmpty().withMessage('Vui lòng nhập họ tên'),
  body('email')
    .trim()
    .matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
    .withMessage('Địa chỉ email không đúng định dạng (không chứa dấu tiếng Việt, phải có @ và tên miền hợp lệ)'),
  body('phone')
    .trim()
    .matches(/^0\d{9}$/)
    .withMessage('Số điện thoại phải bắt đầu bằng số 0 và có đúng 10 chữ số'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Mật khẩu phải có ít nhất 8 ký tự'),
];

const updateProfileValidation = [
  body('name').optional().trim().notEmpty().withMessage('Họ tên không được để trống'),
  body('phone')
    .optional({ values: 'falsy' })
    .customSanitizer((val) => String(val || '').replace(/[\s.-]/g, ''))
    .matches(/^0\d{9}$/)
    .withMessage('Số điện thoại phải bắt đầu bằng số 0 và có đúng 10 chữ số'),
  body('birth_year')
    .optional({ values: 'falsy' })
    .isInt({ min: 1900, max: new Date().getFullYear() })
    .withMessage('Năm sinh không hợp lệ'),
  body('gender')
    .optional({ values: 'falsy' })
    .isIn(['male', 'female', 'other', 'prefer_not_to_say', 'Nam', 'Nữ', 'Khác', 'Không tiết lộ'])
    .withMessage('Giới tính không hợp lệ'),
  body('interests')
    .optional()
    .isArray()
    .withMessage('Danh sách môn thể thao yêu thích không hợp lệ'),
  body('role').not().exists().withMessage('Không được phép tự ý thay đổi quyền hạn (role)'),
  body('permissions').not().exists().withMessage('Không được phép tự ý thay đổi quyền hạn (permissions)'),
];

const loginValidation = [
  body('email').isEmail().withMessage('Email không hợp lệ'),
  body('password').notEmpty().withMessage('Vui lòng nhập mật khẩu'),
];

const forgotPasswordValidation = [
  body('email').isEmail().withMessage('Địa chỉ email không hợp lệ'),
];

const verifyOtpValidation = [
  body('email').isEmail().withMessage('Địa chỉ email không hợp lệ'),
  body('otp')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Mã xác thực phải gồm đúng 6 chữ số'),
];

const resetPasswordValidation = [
  body('email').isEmail().withMessage('Địa chỉ email không hợp lệ'),
  body('resetToken').notEmpty().withMessage('Token đặt lại mật khẩu không được để trống'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('Mật khẩu mới phải có ít nhất 8 ký tự'),
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Vui lòng nhập mật khẩu hiện tại'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('Mật khẩu mới phải có ít nhất 8 ký tự'),
];

module.exports = {
  registerValidation,
  updateProfileValidation,
  loginValidation,
  forgotPasswordValidation,
  verifyOtpValidation,
  resetPasswordValidation,
  changePasswordValidation,
};
