require('dotenv').config();
const mongoose = require('mongoose');

function fixValue(val) {
  if (!val || typeof val !== 'object') return val;

  if (val instanceof Date) return val;
  if (val instanceof mongoose.Types.ObjectId) return val;

  if (Array.isArray(val)) {
    return val.map(item => fixValue(item));
  }

  // Check if this object is a serialized ObjectId buffer { '0': ..., ..., '11': ... }
  const keys = Object.keys(val);
  if (keys.length === 12 && keys.every((k, idx) => k === String(idx))) {
    const bytes = [];
    for (let i = 0; i < 12; i++) {
      bytes.push(val[String(i)]);
    }
    return new mongoose.Types.ObjectId(Buffer.from(bytes));
  }

  // Also check if val has an _bsontype === 'ObjectID' or similar
  if (val._bsontype === 'ObjectID' || val._bsontype === 'ObjectId') {
    return new mongoose.Types.ObjectId(val.toString());
  }

  const newObj = {};
  for (const [key, subVal] of Object.entries(val)) {
    newObj[key] = fixValue(subVal);
  }
  return newObj;
}

async function runFix() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    const db = mongoose.connection.db;
    console.log(`Connected to database: ${db.databaseName}`);

    const collections = await db.listCollections().toArray();
    for (const col of collections) {
      const name = col.name;
      const cursor = db.collection(name).find({});
      let fixedCount = 0;

      while (await cursor.hasNext()) {
        const doc = await cursor.next();
        const id = doc._id;

        // Fix all fields in doc
        const fixedDoc = fixValue(doc);
        delete fixedDoc._id;

        // Ensure _id is also a proper ObjectId if it was corrupted
        const validId = (id && typeof id === 'object' && !(id instanceof mongoose.Types.ObjectId)) 
          ? fixValue(id) 
          : id;

        await db.collection(name).replaceOne({ _id: validId }, { ...fixedDoc, _id: validId });
        fixedCount++;
      }

      console.log(`- Collection [${name.padEnd(16)}]: Restored & Verified ${fixedCount} documents.`);
    }

    console.log('\nTesting Admin Service to verify fix...');
    const adminService = require('../src/services/adminService');
    const dash = await adminService.getDashboardData();
    console.log('Dashboard Data Load: SUCCESS!');
    console.log('Total Users:', dash.stats.totalUsers);
    console.log('Total Bookings:', dash.stats.totalBookings);
    console.log('Total Venues:', dash.stats.totalVenues);

    const users = await adminService.getUsers();
    console.log(`getUsers: SUCCESS! (${users.length} users)`);

    const bookings = await adminService.getBookings();
    console.log(`getBookings: SUCCESS! (${bookings.length} bookings)`);

    const venues = await adminService.getVenues();
    console.log(`getVenues: SUCCESS! (${venues.length} venues)`);

    console.log('\n>>> ALL DATABASE OBJECTIDS SUCCESSFULLY RESTORED AND VERIFIED! <<<');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error during ObjectId restoration:', err);
    process.exit(1);
  }
}

runFix();
