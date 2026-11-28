const { body } = require('express-validator');

const createVenueValidation = [
  body('name').trim().notEmpty().withMessage('Tên cụm sân không được để trống'),
  body('address').trim().notEmpty().withMessage('Địa chỉ không được để trống'),
  body('sport_types').isArray({ min: 1 }).withMessage('Cần ít nhất một môn thể thao'),
];

module.exports = {
  createVenueValidation,
};
