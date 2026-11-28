const express = require('express');
const courtController = require('../controllers/courtController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const { checkCourtOwnership } = require('../middlewares/checkOwnership');

const router = express.Router();

// ----- Public -----
router.get('/:id', courtController.getCourt);
router.get('/:id/availability', courtController.getAvailability);

// ----- Owner của venue cha / Admin -----
router.put('/:id', protect, authorize('owner', 'admin'), checkCourtOwnership(), courtController.updateCourt);
router.delete('/:id', protect, authorize('owner', 'admin'), checkCourtOwnership(), courtController.deleteCourt);

module.exports = router;
