const mongoose = require('mongoose');
const Court = require('../models/Court');
const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const { BOOKING_STATUS, HTTP_STATUS } = require('../constants');

const createCourt = async (venueId, data) => {
  const court = await Court.create({ ...data, venue_id: venueId });
  return court;
};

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
    error.statusCode = HTTP_STATUS.NOT_FOUND;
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
  const activeBooking = await Booking.exists({
    court_id: court._id,
    status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] },
    end_time: { $gt: new Date() },
  });
  if (activeBooking) {
    const error = new Error('Không thể xóa sân con đang có đơn đặt lịch sắp tới');
    error.statusCode = HTTP_STATUS.CONFLICT;
    throw error;
  }
  await court.deleteOne();
};

module.exports = { createCourt, listCourtsByVenue, getCourtById, updateCourt, deleteCourt };
