const nodemailer = require('nodemailer');

/**
 * Cấu hình Transporter gửi email.
 * Hỗ trợ SMTP Gmail (App Password), SendGrid, Mailgun, hoặc bất kỳ SMTP server nào.
 */
const createTransporter = () => {
  const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.EMAIL_PORT || '465', 10);
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS ? process.env.EMAIL_PASS.replace(/\s+/g, '').trim() : '';

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // true nếu 465, false nếu 587/25
    auth: {
      user,
      pass,
    },
  });
};

const escapeHtml = (unsafe = '') =>
  String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

/**
 * Gửi mã OTP xác nhận quên mật khẩu
 * @param {string} toEmail - Địa chỉ email người nhận
 * @param {string} otp - Mã OTP 6 chữ số
 * @param {string} userName - Tên người dùng
 */
const sendPasswordResetOtpEmail = async (toEmail, otp, userName = 'Bạn') => {
  const transporter = createTransporter();
  const safeUserName = escapeHtml(userName);
  const fromEmail = process.env.EMAIL_FROM || (process.env.EMAIL_USER ? `"PlayNEX Support" <${process.env.EMAIL_USER}>` : '"PlayNEX Support" <no-reply@playnex.vn>');

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #0c191d; margin: 0; padding: 24px; color: #334155; }
        .container { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.2); }
        .header { background: #08242a; padding: 32px 24px; text-align: center; border-bottom: 3px solid #7ca811; }
        .brand { color: #ffffff; font-size: 26px; font-weight: 800; letter-spacing: -0.5px; margin: 0; }
        .brand-sub { color: #bfec4b; font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; margin-top: 4px; }
        .content { padding: 32px 28px; }
        .greeting { font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
        .desc { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
        .otp-card { background: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px; }
        .otp-label { font-size: 12px; font-weight: 700; color: #64748b; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 8px; }
        .otp-code { font-size: 34px; font-weight: 800; color: #08242a; letter-spacing: 8px; font-family: 'Courier New', monospace; }
        .warning { font-size: 12px; color: #dc2626; margin-top: 8px; font-weight: 600; }
        .security-notice { font-size: 13px; line-height: 1.5; color: #64748b; border-left: 3px solid #7ca811; padding-left: 12px; margin-top: 20px; }
        .footer { background: #f1f5f9; padding: 20px; text-align: center; font-size: 12px; color: #94a3b8; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="brand">PlayNEX</h1>
          <div class="brand-sub">Nền Tảng Đặt Sân & Thể Thao Cộng Đồng</div>
        </div>
        <div class="content">
          <div class="greeting">Xin chào ${safeUserName},</div>
          <p class="desc">
            Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản PlayNEX của bạn. Hãy sử dụng mã xác thực (OTP) dưới đây để tiếp tục quá trình khôi phục:
          </p>
          <div class="otp-card">
            <div class="otp-label">Mã xác nhận bảo mật</div>
            <div class="otp-code">${otp}</div>
            <div class="warning">⏱️ Mã có hiệu lực trong vòng 5 phút</div>
          </div>
          <div class="security-notice">
            <strong>Lưu ý an toàn:</strong> Tuyệt đối không chia sẻ mã này cho bất kỳ ai, kể cả nhân viên hỗ trợ PlayNEX. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc đổi mật khẩu tài khoản ngay.
          </div>
        </div>
        <div class="footer">
          © 2026 PlayNEX. Tất cả các quyền được bảo lưu.
        </div>
      </div>
    </body>
    </html>
  `;

  if (process.env.NODE_ENV !== 'production' || !transporter) {
    console.log('====================================================');
    console.log(`[EMAIL OTP - DEV] Đang gửi OTP [${otp}] đến email: ${toEmail}`);
    console.log('====================================================');
  }

  if (!transporter) {
    console.warn('[EMAIL WARNING] Chưa cấu hình EMAIL_USER và EMAIL_PASS trong .env. Email không được gửi qua SMTP thực tế (đã ghi log mã OTP ở trên để test).');
    return { sent: false, simulated: true };
  }

  try {
    const info = await transporter.sendMail({
      from: fromEmail,
      to: toEmail,
      subject: `[PlayNEX] ${otp} là mã xác thực đặt lại mật khẩu của bạn`,
      html: htmlContent,
    });
    console.log(`[EMAIL SUCCESS] Email đã được gửi thành công: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[EMAIL ERROR] Lỗi khi gửi email qua SMTP: ${error.message}`);
    // Không làm sập flow nếu gửi mail lỗi, vẫn cho phép tiếp tục
    return { sent: false, error: error.message };
  }
};

module.exports = {
  sendPasswordResetOtpEmail,
};
