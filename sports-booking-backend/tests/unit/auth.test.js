const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const validate = require('../../src/middlewares/validateMiddleware');
const {
  registerValidation,
  updateProfileValidation,
  verifyOtpValidation,
} = require('../../src/validations/authValidation');

const runMiddleware = (validations, body) =>
  new Promise((resolve) => {
    const req = { body };
    const res = {
      statusCode: 200,
      payload: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        this.payload = data;
        resolve({ passed: false, statusCode: this.statusCode, payload: data });
      },
    };
    validate(validations)(req, res, () => {
      resolve({ passed: true, statusCode: 200 });
    });
  });

describe('Auth Validation & Privilege Escalation Protection Tests', () => {
  it('chấp nhận dữ liệu đăng ký hợp lệ chuẩn SĐT Việt Nam và mật khẩu >= 8 ký tự', async () => {
    const result = await runMiddleware(registerValidation, {
      name: 'Nguyễn Văn A',
      email: 'nguyenvana@playnex.vn',
      phone: '0901234567',
      password: 'Password123!',
    });
    assert.equal(result.passed, true);
  });

  it('từ chối đăng ký khi số điện thoại sai định dạng hoặc mật khẩu quá ngắn', async () => {
    const badPhone = await runMiddleware(registerValidation, {
      name: 'Nguyễn Văn A',
      email: 'nguyenvana@playnex.vn',
      phone: '1234567890',
      password: 'Password123!',
    });
    assert.equal(badPhone.passed, false);
    assert.equal(badPhone.statusCode, 400);

    const shortPwd = await runMiddleware(registerValidation, {
      name: 'Nguyễn Văn A',
      email: 'nguyenvana@playnex.vn',
      phone: '0901234567',
      password: '12345',
    });
    assert.equal(shortPwd.passed, false);
    assert.equal(shortPwd.statusCode, 400);
  });

  it('chặn đứng hành vi leo thang đặc quyền (gửi role="admin" hoặc permissions vào PUT /api/auth/profile)', async () => {
    const roleTamper = await runMiddleware(updateProfileValidation, {
      name: 'Hacker',
      role: 'admin',
    });
    assert.equal(roleTamper.passed, false);
    assert.equal(roleTamper.statusCode, 400);

    const permTamper = await runMiddleware(updateProfileValidation, {
      permissions: ['manage_users'],
    });
    assert.equal(permTamper.passed, false);
    assert.equal(permTamper.statusCode, 400);
  });

  it('kiểm tra định dạng mã OTP 6 chữ số chính xác', async () => {
    const validOtp = await runMiddleware(verifyOtpValidation, {
      email: 'user@playnex.vn',
      otp: '482910',
    });
    assert.equal(validOtp.passed, true);

    const invalidOtp = await runMiddleware(verifyOtpValidation, {
      email: 'user@playnex.vn',
      otp: '12AB',
    });
    assert.equal(invalidOtp.passed, false);
  });
});
