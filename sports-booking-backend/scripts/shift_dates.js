require('dotenv').config();
const mongoose = require('mongoose');

function shiftVnpayPayDate(str, offsetMs) {
  if (typeof str !== 'string' || str.length !== 14 || !/^\d{14}$/.test(str)) return str;
  const year = parseInt(str.substring(0, 4), 10);
  const month = parseInt(str.substring(4, 6), 10) - 1;
  const day = parseInt(str.substring(6, 8), 10);
  const hour = parseInt(str.substring(8, 10), 10);
  const minute = parseInt(str.substring(10, 12), 10);
  const second = parseInt(str.substring(12, 14), 10);

  const d = new Date(Date.UTC(year, month, day, hour, minute, second));
  if (isNaN(d.getTime())) return str;

  const shifted = new Date(d.getTime() + offsetMs);
  const yyyy = shifted.getUTCFullYear().toString();
  const MM = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  const HH = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${MM}${dd}${HH}${mm}${ss}`;
}

function shiftObjectDates(obj, offsetMs) {
  if (!obj || typeof obj !== 'object') return obj;
  if (obj instanceof mongoose.Types.ObjectId || obj._bsontype === 'ObjectId' || obj._bsontype === 'ObjectID') {
    return obj;
  }

  if (obj instanceof Date) {
    return new Date(obj.getTime() + offsetMs);
  }

  if (Array.isArray(obj)) {
    return obj.map(item => shiftObjectDates(item, offsetMs));
  }

  const newObj = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value instanceof Date) {
      newObj[key] = new Date(value.getTime() + offsetMs);
    } else if (key === 'vnpay_pay_date' && typeof value === 'string') {
      newObj[key] = shiftVnpayPayDate(value, offsetMs);
    } else if (value && typeof value === 'object') {
      newObj[key] = shiftObjectDates(value, offsetMs);
    } else {
      newObj[key] = value;
    }
  }
  return newObj;
}

async function run() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    const db = mongoose.connection.db;
    console.log(`Connected to database: ${db.databaseName}`);

    const collections = await db.listCollections().toArray();
    let maxDate = null;
    let minDate = null;

    // Step 1: Scan for min/max dates across all collections
    for (const col of collections) {
      const name = col.name;
      const docs = await db.collection(name).find({}).toArray();
      for (const doc of docs) {
        for (const [key, val] of Object.entries(doc)) {
          if (val instanceof Date) {
            if (!maxDate || val > maxDate) maxDate = val;
            if (!minDate || val < minDate) minDate = val;
          }
        }
      }
    }

    console.log(`Current DB Oldest Date: ${minDate ? minDate.toISOString() : 'N/A'}`);
    console.log(`Current DB Latest Date: ${maxDate ? maxDate.toISOString() : 'N/A'}`);

    const now = new Date();
    console.log(`Target Current Time (Now): ${now.toISOString()}`);

    if (!maxDate) {
      console.log('No dates found to shift.');
      process.exit(0);
    }

    // Offset so that maxDate becomes NOW (minus a few minutes so it's fully up to current moment)
    const offsetMs = now.getTime() - maxDate.getTime() - (5 * 60 * 1000); // 5 mins before now
    const offsetDays = (offsetMs / (1000 * 60 * 60 * 24)).toFixed(2);
    console.log(`\n>>> Shifting all database records forward by +${offsetDays} days (+${offsetMs} ms) <<<\n`);

    // Step 2: Apply shift to all collections and documents
    for (const col of collections) {
      const name = col.name;
      const cursor = db.collection(name).find({});
      let updatedCount = 0;

      while (await cursor.hasNext()) {
        const doc = await cursor.next();
        const updatedDoc = shiftObjectDates(doc, offsetMs);

        // Remove _id from replacement payload for $set or replaceOne
        const id = doc._id;
        delete updatedDoc._id;

        await db.collection(name).replaceOne({ _id: id }, { ...updatedDoc, _id: id });
        updatedCount++;
      }

      console.log(`[Collection: ${name}] Updated ${updatedCount} documents.`);
    }

    console.log('\n--- VERIFICATION AFTER SHIFT ---');
    for (const col of collections) {
      const name = col.name;
      const sample = await db.collection(name).findOne({});
      if (sample) {
        const dateFields = [];
        for (const [key, val] of Object.entries(sample)) {
          if (val instanceof Date) {
            dateFields.push(`${key}: ${val.toISOString()}`);
          }
        }
        if (dateFields.length > 0) {
          console.log(`- ${name} sample dates -> ${dateFields.join(', ')}`);
        }
      }
    }

    console.log('\n>>> TOÀN BỘ DỮ LIỆU ĐÃ ĐƯỢC CẬP NHẬT NGÀY THỜI GIAN HIỆN TẠI THÀNH CÔNG! <<<');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Error shifting dates:', err);
    process.exit(1);
  }
}

run();
