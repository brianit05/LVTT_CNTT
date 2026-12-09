require('dotenv').config();
const http = require('http');
const socketIO = require('socket.io');
const app = require('./app');
const connectDB = require('./config/db');
const notificationService = require('./services/notificationService');
const { backfillVenueSlugs } = require('./services/venueService');
const { expireStaleUnpaidBookings } = require('./services/bookingService');
const initSockets = require('./sockets');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  await backfillVenueSlugs();

  // Tạo HTTP server và attach Socket.io
  const server = http.createServer(app);
  const io = socketIO(server, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
      credentials: true,
    },
  });

  // Gán io instance cho notification service
  notificationService.setIO(io);

  // Khởi tạo các Socket Event Handlers module hóa
  initSockets(io);

  // Tiến trình nền định kỳ mỗi 60 giây tự động giải phóng sân giữ chỗ VNPay quá hạn theo cấu hình SystemSetting
  await expireStaleUnpaidBookings().catch(() => {});
  const holdCleanupTimer = setInterval(() => {
    expireStaleUnpaidBookings().catch((err) => {
      console.error('[HoldCleanup] Lỗi quét đơn quá hạn cọc:', err.message);
    });
  }, 60 * 1000);
  if (typeof holdCleanupTimer.unref === 'function') {
    holdCleanupTimer.unref();
  }

  server.listen(PORT, () => {
    console.log(`[Server] Đang chạy ở chế độ ${process.env.NODE_ENV || 'development'} tại port ${PORT}`);
  });
};

startServer();
