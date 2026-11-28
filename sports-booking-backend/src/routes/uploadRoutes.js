const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

const uploadDir = path.join(process.cwd(), 'uploads', 'venues');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext) ? ext : '.bin';
    const prefix = String(req.query.prefix || '').trim().replace(/[^a-zA-Z0-9_-]+/g, '-') || 'upload';
    const uniqueSuffix = `${Date.now()}-${crypto.randomUUID()}`;
    cb(null, `${prefix}-${uniqueSuffix}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Chỉ hỗ trợ JPG/PNG/WEBP/PDF'));
    }
    return cb(null, true);
  },
});

const rejectUnauthorizedVenueUpload = (req, res, next) => {
  const prefix = String(req.query.prefix || '').toLowerCase();
  const isVenueAsset = prefix.includes('venue') || prefix.includes('license');
  if (isVenueAsset && req.user?.role !== 'owner' && req.user?.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Chỉ tài khoản Chủ sân mới được phép tải lên hình ảnh và giấy phép cơ sở sân.',
    });
  }
  return next();
};

router.post('/', protect, rejectUnauthorizedVenueUpload, upload.array('files', 10), (req, res) => {
  const files = req.files || [];
  // Trả về relative path — frontend dùng Vite proxy để load ảnh qua cùng origin
  // (hoặc dùng SERVER_URL để tạo absolute URL nếu cần cho production)
  const baseUrl = process.env.SERVER_URL || '';
  const urls = files.map((file) => `${baseUrl}/uploads/venues/${file.filename}`);
  res.status(200).json({ success: true, data: { files: urls } });
});

module.exports = router;
