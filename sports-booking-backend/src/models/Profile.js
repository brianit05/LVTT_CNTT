const mongoose = require('mongoose');

const profileSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    full_name: {
      type: String,
      trim: true,
      default: '',
    },
    birth_year: {
      type: Number,
      min: 1900,
      max: 2100,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer_not_to_say'],
      default: 'prefer_not_to_say',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    interests: {
      type: [String],
      enum: ['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'running', 'swimming', 'yoga', 'other'],
      default: [],
    },
    role: {
      type: String,
      enum: ['player', 'owner', 'admin'],
      default: 'player',
    },
    permissions: {
      type: [String],
      default: [],
    },
    avatar: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Profile', profileSchema);
