require('dotenv').config({ override: true });
const mongoose = require('mongoose');
const connectDB = require('../../config/db');
const seedUsers = require('./userSeed');
const seedVenues = require('./venueSeed');

const runSeeds = async () => {
  try {
    console.log('--- BẮT ĐẦU NẠP DỮ LIỆU SEED (DATABASE SEEDING) ---');
    await connectDB();

    const users = await seedUsers();
    await seedVenues(users);

    console.log('--- NẠP DỮ LIỆU SEED THÀNH CÔNG! ---');
    process.exit(0);
  } catch (err) {
    console.error('[Seed Error] Lỗi khi nạp seed data:', err);
    process.exit(1);
  }
};

runSeeds();
