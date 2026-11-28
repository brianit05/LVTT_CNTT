require('dotenv').config({ override: true });
const http = require('http');
const socketIO = require('socket.io');
const app = require('./app');
const connectDB = require('./config/db');
const notificationService = require('./services/notificationService');
const { backfillVenueSlugs } = require('./services/venueService');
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

  server.listen(PORT, () => {
    console.log(`[Server] Đang chạy ở chế độ ${process.env.NODE_ENV || 'development'} tại port ${PORT}`);
  });
};

startServer();
