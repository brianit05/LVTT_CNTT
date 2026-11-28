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
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  console.log(`Connected to database: ${db.databaseName}`);

  // Shift all collections by exactly +32 days
  // So Aug 12 -> Sep 13, Aug 21 -> Sep 22, Aug 22 -> Sep 23 (today is Sep 24)
  const offsetDays = 32;
  const offsetMs = offsetDays * 24 * 60 * 60 * 1000;

  console.log(`\nShifting all records by +${offsetDays} days...`);

  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    const name = col.name;
    const cursor = db.collection(name).find({});
    let updatedCount = 0;

    while (await cursor.hasNext()) {
      const doc = await cursor.next();
      const updatedDoc = shiftObjectDates(doc, offsetMs);
      const id = doc._id;
      delete updatedDoc._id;

      await db.collection(name).replaceOne({ _id: id }, { ...updatedDoc, _id: id });
      updatedCount++;
    }

    console.log(`- [${name.padEnd(16)}] Updated ${String(updatedCount).padStart(3)} documents.`);
  }

  console.log('\n--- NEW RANGES ---');
  for (const col of collections) {
    const name = col.name;
    const docs = await db.collection(name).find({}).toArray();
    let colMin = null;
    let colMax = null;

    for (const doc of docs) {
      for (const [k, v] of Object.entries(doc)) {
        if (v instanceof Date) {
          if (!colMin || v < colMin) colMin = v;
          if (!colMax || v > colMax) colMax = v;
        }
      }
    }

    console.log(`[${name.padEnd(16)}] Docs: ${String(docs.length).padStart(3)} | Min: ${colMin ? colMin.toISOString().slice(0, 10) : 'None      '} | Max: ${colMax ? colMax.toISOString().slice(0, 10) : 'None      '}`);
  }

  await mongoose.disconnect();
  console.log('\nFinished successfully!');
}

run();
