const { MongoClient } = require('mongodb');

let client;
let database;

async function connectDatabase(uri = process.env.MONGO_URI) {
  if (database) {
    return database;
  }
  if (!uri) {
    throw new Error('Please set MONGO_URI in server/.env');
  }

  const nextClient = new MongoClient(uri);
  await nextClient.connect();

  try {
    const nextDatabase = nextClient.db();
    await nextDatabase.collection('users').createIndex({ email: 1 }, { unique: true });
    await nextDatabase
      .collection('idempotency_keys')
      .createIndex({ userId: 1, key: 1 }, { unique: true });
    await nextDatabase
      .collection('idempotency_keys')
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 7 });
    client = nextClient;
    database = nextDatabase;
    return database;
  } catch (error) {
    await nextClient.close();
    throw error;
  }
}

function getDatabase() {
  if (!database) {
    throw new Error('MongoDB is not connected.');
  }
  return database;
}

async function closeDatabase() {
  if (client) {
    const connectedClient = client;
    client = undefined;
    database = undefined;
    await connectedClient.close();
  }
}

module.exports = { connectDatabase, getDatabase, closeDatabase };
