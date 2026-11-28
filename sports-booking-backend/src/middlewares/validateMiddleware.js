const { validationResult } = require('express-validator');

/**
 * Middleware kiểm tra kết quả validation từ express-validator.
 * @param {Array} validations - Danh sách các validation chain
 */
const validate = (validations) => {
  return async (req, res, next) => {
    if (Array.isArray(validations)) {
      await Promise.all(validations.map((validation) => validation.run(req)));
    }

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    return res.status(400).json({
      success: false,
      message: errors.array()[0]?.msg || 'Dữ liệu không hợp lệ',
      errors: errors.array(),
    });
  };
};

module.exports = validate;
