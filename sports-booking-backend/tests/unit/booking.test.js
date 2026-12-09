const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Court = require('../../src/models/Court');
const { calculatePrice } = require('../../src/services/bookingService');
const validate = require('../../src/middlewares/validateMiddleware');
const { createBookingValidation } = require('../../src/validations/bookingValidation');

describe('Booking Pricing, Timezone (GMT+7) & Validation Unit Tests', () => {
  it('tính giá mặc định chính xác theo thời lượng thuê sân khi không có pricingRules', () => {
    const court = new Court({
      name: 'Sân 5 số 1',
      sport_type: 'football',
      defaultPricePerHour: 200000,
      pricingRules: [],
    });

    const start = new Date('2026-10-05T17:00:00+07:00');
    const end = new Date('2026-10-05T18:30:00+07:00'); // 1.5 giờ
    const total = calculatePrice(court, start, end);
    assert.equal(total, 300000);
  });

  it('áp dụng đúng khung giá cao điểm theo múi giờ Việt Nam (GMT+7) kể cả khi truyền chuỗi UTC', () => {
    const court = new Court({
      name: 'Sân Cầu Lông VIP',
      sport_type: 'badminton',
      defaultPricePerHour: 100000,
      pricingRules: [
        { dayType: 'weekday', startTime: '06:00', endTime: '17:00', pricePerHour: 120000 },
        { dayType: 'weekday', startTime: '17:00', endTime: '22:00', pricePerHour: 240000 },
      ],
    });

    // Thứ Hai 2026-10-05 từ 16:00 đến 18:00 giờ VN (= 09:00Z -> 11:00Z UTC)
    // 1 giờ đầu (16h-17h) giá 120.000đ + 1 giờ sau (17h-18h) giá 240.000đ = 360.000đ
    const startUtc = new Date('2026-10-05T09:00:00.000Z');
    const endUtc = new Date('2026-10-05T11:00:00.000Z');
    const total = calculatePrice(court, startUtc, endUtc);
    assert.equal(total, 360000);
  });

  it('trả về 0 VNĐ nếu khoảng thời gian không hợp lệ (end <= start)', () => {
    const court = new Court({
      name: 'Sân Tennis A',
      sport_type: 'tennis',
      defaultPricePerHour: 250000,
    });
    const t = new Date('2026-10-05T10:00:00.000Z');
    assert.equal(calculatePrice(court, t, t), 0);
  });

  it('từ chối request tạo booking nếu court_id hoặc phương thức thanh toán sai chuẩn', async () => {
    let statusCode = 200;
    const req = {
      body: {
        court_id: 'not-a-mongo-id',
        start_time: '2026-10-05T10:00:00.000Z',
        end_time: '2026-10-05T11:00:00.000Z',
        payment_method: 'bitcoin',
      },
    };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json() {},
    };
    await validate(createBookingValidation)(req, res, () => {});
    assert.equal(statusCode, 400);
  });

  it('chấp nhận payload đặt nhiều sân con tùy chọn (court_ids) và ghi chú (note) hợp lệ', async () => {
    let nextCalled = false;
    const req = {
      body: {
        court_id: '66f100000000000000000001',
        court_ids: ['66f100000000000000000001', '66f100000000000000000003'],
        count: 2,
        start_time: '2026-12-10T11:00:00.000Z',
        end_time: '2026-12-10T12:00:00.000Z',
        payment_method: 'vnpay',
        deposit_rate: 0.3,
        note: 'Thuê thêm 2 vợt cầu lông tại quầy',
      },
    };
    const res = {
      status() {
        return this;
      },
      json() {},
    };
    await validate(createBookingValidation)(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  });
});
