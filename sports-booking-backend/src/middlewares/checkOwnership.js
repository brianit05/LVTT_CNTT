/**
 * Factory tạo middleware kiểm tra quyền sở hữu một tài nguyên.
 *
 * - Tải resource theo `req.params[paramName]`.
 * - Nếu không tồn tại -> 404.
 * - Nếu req.user.role === 'admin' -> luôn cho qua (admin quản lý toàn sàn).
 * - Nếu req.user._id không khớp với field owner của resource -> 403.
 * - Nếu hợp lệ, gắn resource đã tải vào `req[resourceName]` để controller
 *   phía sau dùng lại (tránh query 2 lần).
 *
 * @param {mongoose.Model} model      Model cần kiểm tra (Venue, Court...)
 * @param {string} ownerField         Tên field lưu chủ sở hữu (mặc định 'owner_id')
 * @param {string} paramName          Tên param trong URL (mặc định 'id')
 * @param {string} resourceName       Tên gắn vào req (mặc định model.modelName viết thường)
 */
const checkOwnership = (
  model,
  { ownerField = 'owner_id', paramName = 'id', resourceName } = {}
) => {
  const attachAs = resourceName || model.modelName.toLowerCase();

  return async (req, res, next) => {
    try {
      const resource = await model.findById(req.params[paramName]);

      if (!resource) {
        return res.status(404).json({
          success: false,
          message: `Không tìm thấy ${model.modelName} với id đã cho`,
        });
      }

      const isAdmin = req.user.role === 'admin';
      const isOwner = resource[ownerField].toString() === req.user._id.toString();

      if (!isAdmin && !isOwner) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không có quyền thao tác trên tài nguyên này',
        });
      }

      req[attachAs] = resource;
      next();
    } catch (err) {
      next(err);
    }
  };
};

/**
 * Middleware riêng cho Court: Court không lưu owner_id trực tiếp, mà thông qua
 * Venue cha (court.venue_id -> venue.owner_id). Nên cần join 1 bước trước khi
 * so sánh quyền sở hữu.
 */
const Court = require('../models/Court');
const Venue = require('../models/Venue');

const checkCourtOwnership = ({ paramName = 'id' } = {}) => {
  return async (req, res, next) => {
    try {
      const court = await Court.findById(req.params[paramName]);
      if (!court) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy sân với id đã cho' });
      }

      const venue = await Venue.findById(court.venue_id);
      if (!venue) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy cơ sở của sân này' });
      }

      const isAdmin = req.user.role === 'admin';
      const isOwner = venue.owner_id.toString() === req.user._id.toString();

      if (!isAdmin && !isOwner) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền thao tác trên sân này' });
      }

      req.court = court;
      req.venue = venue;
      next();
    } catch (err) {
      next(err);
    }
  };
};

module.exports = checkOwnership;
module.exports.checkCourtOwnership = checkCourtOwnership;
