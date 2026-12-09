const Venue = require('../../models/Venue');
const Court = require('../../models/Court');

const seedVenues = async (users) => {
  const ownerNam = users.find((u) => u.email === 'owner.nam@playnex.vn') || users.find((u) => u.role === 'owner') || users[0];
  const ownerLan = users.find((u) => u.email === 'owner.lan@playnex.vn') || ownerNam;

  const venuesData = [
    {
      name: 'Cụm Sân Thể Thao PlayNEX Central',
      description: 'Trung tâm thể thao đa năng với sân bóng đá cỏ nhân tạo và sân cầu lông tiêu chuẩn thi đấu.',
      detailed_address: 'Số 123 Đường Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh',
      region: 'Miền Nam',
      province: 'Hồ Chí Minh',
      latitude: 10.7599,
      longitude: 106.6822,
      open_time: '06:00',
      close_time: '23:00',
      business_license_url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=800&q=80',
      sports: ['Bóng đá', 'Cầu lông'],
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
      owner_id: ownerNam._id,
      equipment_catalog: [
        {
          code: 'VCL-YNX88D',
          name: 'Vợt Cầu lông Yonex Astrox 88D',
          brand: 'Yonex',
          category: 'racket',
          item_type: 'returnable',
          pricing_type: 'per_session',
          unit: 'cây',
          price_per_unit: 35000,
          security_deposit: 200000,
          replacement_fee: 850000,
          total_quantity: 12,
          maintenance_quantity: 1,
          is_active: true,
          note: 'Đã căng cước sẵn 10.5kg, quấn cán mới',
        },
        {
          code: 'OCL-HY12',
          name: 'Ống cầu lông thi đấu Hải Yến',
          brand: 'Hải Yến',
          category: 'ball',
          item_type: 'consumable',
          pricing_type: 'per_session',
          unit: 'ống',
          price_per_unit: 65000,
          security_deposit: 0,
          replacement_fee: 0,
          total_quantity: 20,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Ống 12 quả tiêu chuẩn giao hữu (bán đứt theo ca)',
        },
        {
          code: 'BIB-SET07',
          name: 'Áo lưới chia đội (Bib)',
          brand: 'PlayNEX Gear',
          category: 'apparel',
          item_type: 'returnable',
          pricing_type: 'per_session',
          unit: 'bộ',
          sizes: ['FreeSize'],
          price_per_unit: 40000,
          security_deposit: 100000,
          replacement_fee: 250000,
          total_quantity: 10,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Bộ 7 áo giặt sạch khử khuẩn mỗi ca',
        },
        {
          code: 'BDL-FIFA5',
          name: 'Bóng đá Động Lực số 5 chuẩn FIFA',
          brand: 'Động Lực',
          category: 'ball',
          item_type: 'returnable',
          pricing_type: 'per_session',
          unit: 'quả',
          price_per_unit: 30000,
          security_deposit: 150000,
          replacement_fee: 450000,
          total_quantity: 15,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Bơm căng tiêu chuẩn thi đấu sân cỏ nhân tạo',
        },
        {
          code: 'GTT-KAW01',
          name: 'Giày Cầu lông & Sân cỏ Kawasaki chống trượt',
          brand: 'Kawasaki',
          category: 'shoes',
          item_type: 'returnable',
          pricing_type: 'per_session',
          unit: 'đôi',
          sizes: ['39', '40', '41', '42', '43'],
          price_per_unit: 35000,
          security_deposit: 150000,
          replacement_fee: 550000,
          total_quantity: 14,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Khử khuẩn tia UV sau mỗi lượt thuê',
        },
      ],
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
      region: 'Miền Nam',
      province: 'Hồ Chí Minh',
      latitude: 10.7721,
      longitude: 106.7219,
      open_time: '06:00',
      close_time: '23:00',
      business_license_url: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80',
      sports: ['Pickleball', 'Tennis'],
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
      owner_id: ownerLan._id,
      equipment_catalog: [
        {
          code: 'VPK-T700P',
          name: 'Vợt Pickleball Carbon T700 Pro',
          brand: 'Joola',
          category: 'racket',
          item_type: 'returnable',
          pricing_type: 'per_session',
          unit: 'cây',
          price_per_unit: 45000,
          security_deposit: 250000,
          replacement_fee: 950000,
          total_quantity: 16,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Mặt nhám 16mm tạo xoáy chuẩn giải đấu',
        },
        {
          code: 'BPK-X40',
          name: 'Hộp bóng Pickleball Franklin X-40',
          brand: 'Franklin',
          category: 'ball',
          item_type: 'consumable',
          pricing_type: 'per_session',
          unit: 'hộp',
          price_per_unit: 30000,
          security_deposit: 0,
          replacement_fee: 0,
          total_quantity: 20,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Hộp 3 bóng ngoài trời 40 lỗ',
        },
        {
          code: 'VTN-WLS98',
          name: 'Vợt Tennis Wilson Blade 98',
          brand: 'Wilson',
          category: 'racket',
          item_type: 'returnable',
          pricing_type: 'per_hour',
          unit: 'cây',
          price_per_unit: 40000,
          security_deposit: 300000,
          replacement_fee: 1500000,
          total_quantity: 8,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Trọng lượng 300g, đan dây Luxilon (tính theo giờ)',
        },
        {
          code: 'GTT-ASICS',
          name: 'Giày thể thao đế kếp chống trượt',
          brand: 'Asics',
          category: 'shoes',
          item_type: 'returnable',
          pricing_type: 'per_session',
          sizes: ['38', '39', '40', '41', '42', '43'],
          unit: 'đôi',
          price_per_unit: 35000,
          security_deposit: 150000,
          replacement_fee: 650000,
          total_quantity: 12,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Đủ size 38–43 khử khuẩn tia UV',
        },
      ],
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
    {
      name: 'Trung Tâm Pickleball & Cầu Lông PlayNEX Quận 7',
      description: 'Cơ sở 2 thuộc chuỗi Nam Sport với mặt thảm thi đấu BWF và cụm sân Pickleball mái che thoáng mát.',
      detailed_address: 'Số 88 Nguyễn Thị Thập, Phường Bình Thuận, Quận 7, TP. Hồ Chí Minh',
      region: 'Miền Nam',
      province: 'Hồ Chí Minh',
      latitude: 10.7379,
      longitude: 106.7168,
      open_time: '06:00',
      close_time: '23:00',
      business_license_url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=800&q=80',
      sports: ['Pickleball', 'Cầu lông'],
      amenities: ['Wifi', 'Bãi đỗ ô tô', 'Cho thuê vợt Carbon', 'Phòng thay đồ máy lạnh'],
      images: [
        'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=1200&q=80',
      ],
      price_per_hour: 160000,
      court_count: 2,
      rating: 4.7,
      ratingCount: 11,
      status: 'approved',
      owner_id: ownerNam._id,
      equipment_catalog: [
        {
          code: 'VPK-CRB16',
          name: 'Vợt Pickleball Carbon 16mm',
          brand: 'Joola',
          category: 'racket',
          item_type: 'returnable',
          pricing_type: 'per_session',
          unit: 'cây',
          price_per_unit: 40000,
          security_deposit: 250000,
          replacement_fee: 900000,
          total_quantity: 12,
          maintenance_quantity: 1,
          is_active: true,
          note: 'Trợ lực êm tay cho cả người mới và bán chuyên',
        },
        {
          code: 'BPK-PRO03',
          name: 'Hộp bóng Pickleball thi đấu',
          brand: 'Selkirk',
          category: 'ball',
          item_type: 'consumable',
          pricing_type: 'per_session',
          unit: 'hộp',
          price_per_unit: 30000,
          security_deposit: 0,
          replacement_fee: 0,
          total_quantity: 15,
          maintenance_quantity: 0,
          is_active: true,
          note: 'Hộp 3 quả dùng trọn ca',
        },
      ],
      courts: [
        {
          name: 'Sân Pickleball Mái Che 1',
          sport_type: 'pickleball',
          capacity: 4,
          defaultPricePerHour: 160000,
          pricingRules: [
            { dayType: 'weekday', startTime: '17:00', endTime: '22:00', pricePerHour: 210000 },
            { dayType: 'weekend', startTime: '06:00', endTime: '22:00', pricePerHour: 230000 },
          ],
        },
        {
          name: 'Sân Cầu Lông Thảm BWF 1',
          sport_type: 'badminton',
          capacity: 4,
          defaultPricePerHour: 110000,
          pricingRules: [
            { dayType: 'weekday', startTime: '18:00', endTime: '22:00', pricePerHour: 150000 },
            { dayType: 'weekend', startTime: '07:00', endTime: '22:00', pricePerHour: 170000 },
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
      Object.assign(venue, {
        region: venueInfo.region,
        province: venueInfo.province,
        latitude: venueInfo.latitude,
        longitude: venueInfo.longitude,
        open_time: venueInfo.open_time,
        close_time: venueInfo.close_time,
        business_license_url: venueInfo.business_license_url,
        sports: venueInfo.sports,
        owner_id: venueInfo.owner_id,
      });
      if (!venue.equipment_catalog || venue.equipment_catalog.length === 0) {
        venue.equipment_catalog = venueInfo.equipment_catalog || [];
      } else {
        for (const seedEq of venueInfo.equipment_catalog || []) {
          const match = venue.equipment_catalog.find((e) => e.name === seedEq.name);
          if (match && !match.code) {
            Object.assign(match, {
              code: seedEq.code,
              brand: seedEq.brand,
              item_type: seedEq.item_type,
              pricing_type: seedEq.pricing_type,
              sizes: seedEq.sizes || [],
              security_deposit: seedEq.security_deposit || 0,
              replacement_fee: seedEq.replacement_fee || 0,
              maintenance_quantity: seedEq.maintenance_quantity || 0,
            });
          } else if (!match) {
            venue.equipment_catalog.push(seedEq);
          }
        }
      }
      await venue.save();
      console.log(`[Seed] Đã đồng bộ chuẩn hóa Venue: ${venue.name}`);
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
