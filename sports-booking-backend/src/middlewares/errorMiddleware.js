const notFound = (req, res, next) => {
  const error = new Error(`Không tìm thấy đường dẫn: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

/**
 * Middleware xử lý lỗi tập trung. Đặt cuối cùng trong app.js.
 * Mọi lỗi (throw trong controller/service, hoặc next(error)) đều đi qua đây.
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Lỗi server không xác định';

  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0];
    message = `Giá trị của '${field}' đã tồn tại trong hệ thống`;
  }

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Định dạng mã định danh (${err.path}) không hợp lệ`;
  }

  if (err.name === 'MulterError') {
    statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE'
      ? 'Kích thước tệp tải lên vượt quá giới hạn 10MB'
      : `Lỗi tải tệp lên: ${err.message}`;
  }

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  }

  res.status(statusCode).json({
    success: false,
    message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  });
};

module.exports = { notFound, errorHandler };
