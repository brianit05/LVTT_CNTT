const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Vui lòng nhập họ tên'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Vui lòng nhập email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Email không hợp lệ hoặc chứa ký tự có dấu'],
    },
    password: {
      type: String,
      required: [true, 'Vui lòng nhập mật khẩu'],
      minlength: [8, 'Mật khẩu phải có ít nhất 8 ký tự'],
      select: false, // mặc định không trả về password khi query
    },
    phone: {
      type: String,
      trim: true,
      match: [/^0\d{9}$/, 'Số điện thoại phải bắt đầu bằng số 0 và có đúng 10 chữ số'],
    },
    role: {
      type: String,
      enum: {
        values: ['player', 'owner', 'admin'],
        message: 'Role phải là một trong: player, owner, admin',
      },
      default: 'player',
    },
    avatar: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true, // Admin có thể khóa (isActive=false) khi xử lý tranh chấp
    },
  },
  { timestamps: true }
);

// Hash mật khẩu trước khi lưu (chỉ hash khi password bị thay đổi)
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// So sánh mật khẩu nhập vào với mật khẩu đã hash trong DB
userSchema.methods.comparePassword = async function comparePassword(enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Loại bỏ password khi convert sang JSON (trả về response)
userSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
