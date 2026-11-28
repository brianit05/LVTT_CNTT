const mongoose = require('mongoose');

const venueSchema = new mongoose.Schema(
  {
    owner_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Vui lòng nhập tên cơ sở'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    detailed_address: {
      type: String,
      trim: true,
      default: '',
    },
    region: {
      type: String,
      trim: true,
      index: true,
    },
    province: {
      type: String,
      trim: true,
      index: true,
    },
    sports: {
      type: [String],
      default: [],
    },
    amenities: {
      type: [String],
      default: [],
    },
    images: {
      type: [String], // URL ảnh (Cloudinary/S3)
      default: [],
    },
    business_license_url: {
      type: String,
      trim: true,
      default: '',
    },
    price_per_hour: {
      type: Number,
      min: 0,
      default: 0,
    },
    court_count: {
      type: Number,
      min: 1,
      default: 1,
    },
    quick_updates: {
      type: [String],
      default: [],
    },
    quick_updates: {
      type: [String],
      default: [],
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
    },
    slug: {
      type: String,
      trim: true,
      index: true,
      sparse: true,
      unique: true,
    },
    // Trạng thái kiểm duyệt bởi Admin — sân mới đăng ký mặc định 'pending'
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

venueSchema.index({ name: 'text', detailed_address: 'text' });

venueSchema.pre('save', async function (next) {
  if (this.isModified('name') || !this.slug) {
    const { generateUniqueSlug } = require('../utils/slugify');
    this.slug = await generateUniqueSlug(this.constructor, this.name, this._id);
  }
  next();
});

module.exports = mongoose.model('Venue', venueSchema);
