const mongoose = require('mongoose');

/**
 * Kết nối tới MongoDB bằng chuỗi kết nối trong biến môi trường MONGO_URI.
 * Nếu kết nối thất bại, dừng toàn bộ tiến trình server (fail-fast)
 * để tránh chạy API mà không có Database phía sau.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`[DB] Đã kết nối MongoDB: ${conn.connection.host}`);
  } catch (error) {
    console.error(`[DB] Lỗi kết nối MongoDB: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
