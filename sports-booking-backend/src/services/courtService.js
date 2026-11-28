const Court = require('../models/Court');

const createCourt = async (venueId, data) => {
  const court = await Court.create({ ...data, venue_id: venueId });
  return court;
};

const mongoose = require('mongoose');
const Venue = require('../models/Venue');

const listCourtsByVenue = async (venueIdOrSlug) => {
  let venueId = venueIdOrSlug;
  if (!mongoose.Types.ObjectId.isValid(venueIdOrSlug)) {
    const venue = await Venue.findOne({ slug: venueIdOrSlug }).select('_id').lean();
    if (venue) venueId = venue._id;
  }
  return Court.find({ venue_id: venueId, isActive: true }).sort({ createdAt: 1 });
};

const getCourtById = async (id) => {
  const court = await Court.findById(id);
  if (!court) {
    const error = new Error('Không tìm thấy sân');
    error.statusCode = 404;
    throw error;
  }
  return court;
};

const updateCourt = async (court, updates) => {
  const allowedFields = ['name', 'sport_type', 'capacity', 'pricingRules', 'defaultPricePerHour', 'isActive'];
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) court[field] = updates[field];
  });
  await court.save();
  return court;
};

const deleteCourt = async (court) => {
  await court.deleteOne();
};

module.exports = { createCourt, listCourtsByVenue, getCourtById, updateCourt, deleteCourt };
