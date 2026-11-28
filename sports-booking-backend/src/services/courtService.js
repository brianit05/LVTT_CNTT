const mongoose = require('mongoose');
const Court = require('../models/Court');
const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const { BOOKING_STATUS, HTTP_STATUS } = require('../constants');

const createCourt = async (venueId, data) => {
  const court = await Court.create({ ...data, venue_id: venueId });
  return court;
};

const listCourtsByVenue = async (venueIdOrSlug, { includeInactive = false } = {}) => {
  let venueId = venueIdOrSlug;
  if (!mongoose.Types.ObjectId.isValid(venueIdOrSlug)) {
    const venue = await Venue.findOne({ slug: venueIdOrSlug }).select('_id').lean();
    if (venue) venueId = venue._id;
  }
  const filter = { venue_id: venueId };
  if (!includeInactive) filter.isActive = true;
  return Court.find(filter).sort({ createdAt: 1 });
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
  const hasAnyBooking = await Booking.exists({
    court_id: court._id,
  });
  if (hasAnyBooking) {
    const error = new Error(
      'Không thể xóa cứng sân con đã có lịch sử đặt sân hoặc lịch hẹn sắp tới. Vui lòng dùng nút "Tạm dừng" để ngừng nhận lịch mà vẫn bảo toàn sổ sách kế toán.'
    );
    error.statusCode = HTTP_STATUS.CONFLICT;
    throw error;
  }
  await court.deleteOne();
};

module.exports = { createCourt, listCourtsByVenue, getCourtById, updateCourt, deleteCourt };
