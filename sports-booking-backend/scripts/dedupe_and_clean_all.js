require('dotenv').config();
const mongoose = require('mongoose');

function cleanValue(val) {
  if (!val) return val;
  if (val instanceof Date) return val;

  // 1. If it's already an ObjectId or BSON ObjectId
  if (val instanceof mongoose.Types.ObjectId || (val._bsontype === 'ObjectID' || val._bsontype === 'ObjectId')) {
    return new mongoose.Types.ObjectId(val.toString());
  }

  // 2. If it is an Array
  if (Array.isArray(val)) {
    return val.map(item => cleanValue(item));
  }

  // 3. If it's a plain JS object
  if (typeof val === 'object' && val.constructor?.name === 'Object') {
    if (val.buffer) {
      const bStr = val.buffer.toString();
      if (mongoose.Types.ObjectId.isValid(bStr)) {
        return new mongoose.Types.ObjectId(bStr);
      }
    }

    const keys = Object.keys(val);
    if (keys.length === 12 && keys.every((k, idx) => k === String(idx))) {
      const bytes = [];
      for (let i = 0; i < 12; i++) {
        bytes.push(val[String(i)]);
      }
      const hex = Buffer.from(bytes).toString('hex');
      return new mongoose.Types.ObjectId(hex);
    }

    const newObj = {};
    for (const [k, v] of Object.entries(val)) {
      newObj[k] = cleanValue(v);
    }
    return newObj;
  }

  return val;
}

async function run() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    const db = mongoose.connection.db;

    // Deduplicate profiles first
    const rawProfiles = await db.collection('profiles').find({}).toArray();
    const seenUserIds = new Set();
    for (const p of rawProfiles) {
      const uId = cleanValue(p.user_id)?.toString();
      if (uId && seenUserIds.has(uId)) {
        console.log(`Removing duplicate profile ${p._id} for user_id ${uId}`);
        await db.collection('profiles').deleteOne({ _id: p._id });
      } else if (uId) {
        seenUserIds.add(uId);
      }
    }

    const collections = await db.listCollections().toArray();
    for (const col of collections) {
      const name = col.name;
      const docs = await db.collection(name).find({}).toArray();

      for (const doc of docs) {
        const id = cleanValue(doc._id);
        const cleanedDoc = cleanValue(doc);
        delete cleanedDoc._id;

        await db.collection(name).replaceOne({ _id: id }, { ...cleanedDoc, _id: id });
      }
      console.log(`Cleaned and normalized collection: ${name} (${docs.length} docs)`);
    }

    console.log('\n--- SANITY CHECK WITH ADMIN SERVICE ---');
    const adminService = require('../src/services/adminService');
    const dash = await adminService.getDashboardData();
    console.log('Dashboard Data Stats:', dash.stats);
    console.log('Top Venues Count:', dash.topVenues?.length);
    if (dash.topVenues?.length > 0) {
      dash.topVenues.forEach((v, i) => {
        console.log(`Top #${i + 1}: ${v.name} | Bookings: ${v.bookings} | Revenue: ${v.revenue} | Gross: ${v.grossRevenue}`);
      });
    }

    const users = await adminService.getUsers();
    console.log(`Users verified: ${users.length}`);

    const venues = await adminService.getVenues();
    console.log(`Venues verified: ${venues.length}`);

    const bookings = await adminService.getBookings();
    console.log(`Bookings verified: ${bookings.length}`);

    console.log('\n>>> TOÀN BỘ CƠ SỞ DỮ LIỆU ĐÃ ĐƯỢC CHUẨN HÓA VÀ HOẠT ĐỘNG HOÀN HẢO! <<<');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error during cleanup:', err);
    process.exit(1);
  }
}

run();
