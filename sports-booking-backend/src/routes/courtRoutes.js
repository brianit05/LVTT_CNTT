const express = require('express');
const courtController = require('../controllers/courtController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const { checkCourtOwnership } = require('../middlewares/checkOwnership');

const router = express.Router();

router.get('/:id', courtController.getCourt);
router.get('/:id/availability', courtController.getAvailability);

router.put('/:id', protect, authorize('owner'), checkCourtOwnership(), courtController.updateCourt);
router.patch('/:id/toggle-status', protect, authorize('owner'), checkCourtOwnership(), courtController.toggleCourtStatus);
router.delete('/:id', protect, authorize('owner'), checkCourtOwnership(), courtController.deleteCourt);

module.exports = router;
