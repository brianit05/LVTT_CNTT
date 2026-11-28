describe('Auth Validation & Unit Tests', () => {
  test('Email hợp lệ phải vượt qua định dạng chuẩn', () => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    expect(emailRegex.test('admin@playnex.vn')).toBe(true);
    expect(emailRegex.test('user.test@gmail.com')).toBe(true);
    expect(emailRegex.test('invalid-email-no-domain')).toBe(false);
  });

  test('Số điện thoại Việt Nam hợp lệ phải có đúng 10 số và bắt đầu bằng 0', () => {
    const phoneRegex = /^0\d{9}$/;
    expect(phoneRegex.test('0901234567')).toBe(true);
    expect(phoneRegex.test('0389998888')).toBe(true);
    expect(phoneRegex.test('1234567890')).toBe(false);
    expect(phoneRegex.test('090123456')).toBe(false);
  });
});
