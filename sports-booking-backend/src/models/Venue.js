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
    latitude: {
      type: Number,
      min: -90,
      max: 90,
      default: null,
    },
    longitude: {
      type: Number,
      min: -180,
      max: 180,
      default: null,
    },
    sports: {
      type: [String],
      default: [],
    },
    open_time: {
      type: String,
      default: '06:00',
      trim: true,
    },
    close_time: {
      type: String,
      default: '23:00',
      trim: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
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
    // Trạng thái kiểm duyệt bởi Admin — sân mới đăng ký mặc định 'pending', có thể khóa 'locked'
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'locked'],
      default: 'pending',
      index: true,
    },
    lockVersion: {
      type: Number,
      default: 0,
    },
    equipment_catalog: {
      type: [
        {
          code: { type: String, trim: true, default: '' },
          name: { type: String, required: true, trim: true },
          brand: { type: String, trim: true, default: '' },
          category: {
            type: String,
            enum: ['racket', 'ball', 'shoes', 'apparel', 'accessory', 'other'],
            default: 'racket',
          },
          item_type: {
            type: String,
            enum: ['returnable', 'consumable'],
            default: 'returnable',
          },
          pricing_type: {
            type: String,
            enum: ['per_session', 'per_hour'],
            default: 'per_session',
          },
          unit: { type: String, trim: true, default: 'cái' },
          sizes: { type: [String], default: [] },
          image_url: { type: String, trim: true, default: '' },
          price_per_unit: { type: Number, required: true, min: 0, default: 0 },
          security_deposit: { type: Number, min: 0, default: 0 },
          replacement_fee: { type: Number, min: 0, default: 0 },
          total_quantity: { type: Number, required: true, min: 0, default: 1 },
          maintenance_quantity: { type: Number, min: 0, default: 0 },
          is_active: { type: Boolean, default: true },
          note: { type: String, trim: true, default: '' },
        },
      ],
      default: [],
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
