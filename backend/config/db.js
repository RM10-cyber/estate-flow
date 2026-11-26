const dns = require('dns');
const mongoose = require('mongoose');
const config = require('./index');

// Some networks fail SRV lookups for mongodb+srv:// URIs; public resolvers fix it.
dns.setServers(['8.8.8.8', '1.1.1.1']);

async function connectDB(options = {}) {
  if (!config.mongoUri) throw new Error('MONGO_URI is not set in backend/.env');
  const conn = await mongoose.connect(config.mongoUri, {
    dbName: options.dbName || config.mongoDbName,
    serverSelectionTimeoutMS: 15000,
  });
  if (!options.silent) console.log(`MongoDB connected (db: ${conn.connection.name})`);
  return conn;
}

module.exports = connectDB;
