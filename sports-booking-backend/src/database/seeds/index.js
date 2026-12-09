require('dotenv').config({ override: true });
const mongoose = require('mongoose');
const connectDB = require('../../config/db');
const seedUsers = require('./userSeed');
const seedVenues = require('./venueSeed');
const seedBookings = require('./bookingSeed');
const SystemSetting = require('../../models/SystemSetting');

const runSeeds = async () => {
  try {
    console.log('--- BẮT ĐẦU NẠP DỮ LIỆU SEED (DATABASE SEEDING) ---');
    await connectDB();

    await SystemSetting.findOneAndUpdate(
      { key: 'platform_config' },
      {
        $setOnInsert: {
          key: 'platform_config',
          commissionRate: 0.05,
          vnpayHoldMinutes: 15,
          maxUnsettledCommissionVnd: 2000000,
          autoApproveCleanPosts: true,
        },
      },
      { upsert: true, new: true }
    );
    console.log('[Seed] Đã khởi tạo cấu hình vận hành sàn SystemSetting (platform_config)');

    const users = await seedUsers();
    await seedVenues(users);
    await seedBookings(users);

    console.log('--- NẠP DỮ LIỆU SEED THÀNH CÔNG! ---');
    process.exit(0);
  } catch (err) {
    console.error('[Seed Error] Lỗi khi nạp seed data:', err);
    process.exit(1);
  }
};

runSeeds();
