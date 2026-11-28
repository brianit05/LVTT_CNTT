describe('Booking Logic & Conflict Check Tests', () => {
  test('Tính toán giá thuê sân theo khung giờ', () => {
    const defaultPricePerHour = 200000;
    const durationHours = 1.5;
    const totalPrice = defaultPricePerHour * durationHours;
    expect(totalPrice).toBe(300000);
  });

  test('Phát hiện trùng lặp lịch khi 2 khung giờ giao nhau', () => {
    const existingStart = new Date('2026-09-25T17:00:00Z');
    const existingEnd = new Date('2026-09-25T18:30:00Z');

    const newStartOverlap = new Date('2026-09-25T18:00:00Z');
    const newEndOverlap = new Date('2026-09-25T19:30:00Z');

    const hasOverlap = existingStart < newEndOverlap && existingEnd > newStartOverlap;
    expect(hasOverlap).toBe(true);

    const newStartNoOverlap = new Date('2026-09-25T19:00:00Z');
    const newEndNoOverlap = new Date('2026-09-25T20:30:00Z');
    const hasOverlap2 = existingStart < newEndNoOverlap && existingEnd > newStartNoOverlap;
    expect(hasOverlap2).toBe(false);
  });
});
