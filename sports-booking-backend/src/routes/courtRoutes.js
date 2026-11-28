const express = require('express');
const courtController = require('../controllers/courtController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const { checkCourtOwnership } = require('../middlewares/checkOwnership');

const router = express.Router();

// ----- Public -----
router.get('/:id', courtController.getCourt);
router.get('/:id/availability', courtController.getAvailability);

// ----- Chỉ Chủ sân sở hữu trực tiếp mới được sửa biểu giá, bật/tắt bảo trì hoặc xóa sân con -----
router.put('/:id', protect, authorize('owner'), checkCourtOwnership(), courtController.updateCourt);
router.patch('/:id/toggle-status', protect, authorize('owner'), checkCourtOwnership(), courtController.toggleCourtStatus);
router.delete('/:id', protect, authorize('owner'), checkCourtOwnership(), courtController.deleteCourt);

module.exports = router;
