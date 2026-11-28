const Venue = require('../../models/Venue');
const Court = require('../../models/Court');

const seedVenues = async (users) => {
  const owner = users.find((u) => u.role === 'owner') || users[0];

  const venuesData = [
    {
      name: 'Cụm Sân Thể Thao PlayNEX Central',
      description: 'Trung tâm thể thao đa năng với sân bóng đá cỏ nhân tạo và sân cầu lông tiêu chuẩn thi đấu.',
      detailed_address: 'Số 123 Đường Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh',
      region: 'Quận 5',
      province: 'TP. Hồ Chí Minh',
      sports: ['football', 'badminton'],
      amenities: ['Wifi', 'Bãi đỗ xe', 'Căng tin', 'Tắm nóng lạnh', 'Đèn LED cao cấp'],
      images: [
        'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
      ],
      price_per_hour: 200000,
      court_count: 3,
      rating: 4.8,
      ratingCount: 15,
      status: 'approved',
      owner_id: owner._id,
      courts: [
        {
          name: 'Sân bóng đá số 1 (Sân 5)',
          sport_type: 'football',
          capacity: 5,
          defaultPricePerHour: 250000,
          pricingRules: [
            { dayType: 'weekday', startTime: '17:00', endTime: '22:00', pricePerHour: 350000 },
            { dayType: 'weekend', startTime: '06:00', endTime: '22:00', pricePerHour: 400000 },
          ],
        },
        {
          name: 'Sân bóng đá số 2 (Sân 5)',
          sport_type: 'football',
          capacity: 5,
          defaultPricePerHour: 250000,
          pricingRules: [
            { dayType: 'weekday', startTime: '17:00', endTime: '22:00', pricePerHour: 350000 },
            { dayType: 'weekend', startTime: '06:00', endTime: '22:00', pricePerHour: 400000 },
          ],
        },
        {
          name: 'Sân Cầu lông Pro 1',
          sport_type: 'badminton',
          capacity: 4,
          defaultPricePerHour: 120000,
          pricingRules: [
            { dayType: 'weekday', startTime: '18:00', endTime: '22:00', pricePerHour: 160000 },
            { dayType: 'weekend', startTime: '07:00', endTime: '22:00', pricePerHour: 180000 },
          ],
        },
      ],
    },
    {
      name: 'CLB Pickleball & Tennis Sài Gòn Star',
      description: 'Cụm sân Pickleball và Tennis mặt sân chuẩn quốc tế, đèn chiếu sáng ban đêm.',
      detailed_address: 'Khu Đô Thị Sala, Phường An Lợi Đông, TP. Thủ Đức, TP. Hồ Chí Minh',
      region: 'TP. Thủ Đức',
      province: 'TP. Hồ Chí Minh',
      sports: ['pickleball', 'tennis'],
      amenities: ['Wifi', 'Máy lạnh phòng chờ', 'Cho thuê vợt', 'Bãi đỗ ô tô'],
      images: [
        'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=1200&q=80',
      ],
      price_per_hour: 180000,
      court_count: 2,
      rating: 4.9,
      ratingCount: 22,
      status: 'approved',
      owner_id: owner._id,
      courts: [
        {
          name: 'Sân Pickleball VIP 1',
          sport_type: 'pickleball',
          capacity: 4,
          defaultPricePerHour: 180000,
          pricingRules: [
            { dayType: 'weekday', startTime: '17:00', endTime: '22:00', pricePerHour: 220000 },
            { dayType: 'weekend', startTime: '06:00', endTime: '22:00', pricePerHour: 250000 },
          ],
        },
        {
          name: 'Sân Tennis Sân Cứng 1',
          sport_type: 'tennis',
          capacity: 4,
          defaultPricePerHour: 200000,
          pricingRules: [
            { dayType: 'weekday', startTime: '17:00', endTime: '22:00', pricePerHour: 280000 },
            { dayType: 'weekend', startTime: '06:00', endTime: '22:00', pricePerHour: 300000 },
          ],
        },
      ],
    },
  ];

  for (const vData of venuesData) {
    const { courts, ...venueInfo } = vData;
    let venue = await Venue.findOne({ name: venueInfo.name });
    if (!venue) {
      venue = await Venue.create(venueInfo);
      console.log(`[Seed] Đã tạo Venue: ${venue.name}`);
    } else {
      console.log(`[Seed] Venue đã tồn tại: ${venue.name}`);
    }

    if (courts && courts.length > 0) {
      for (const courtItem of courts) {
        let existingCourt = await Court.findOne({ venue_id: venue._id, name: courtItem.name });
        if (!existingCourt) {
          await Court.create({ ...courtItem, venue_id: venue._id });
          console.log(`  └─ [Seed] Đã tạo Court: ${courtItem.name}`);
        }
      }
    }
  }
};

module.exports = seedVenues;
