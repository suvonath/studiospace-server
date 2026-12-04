import { MongoClient, Db } from "mongodb";

const options = {
  maxPoolSize: 10,
};

declare global {
  var __studiospaceMongoClient: MongoClient | undefined;
}

/**
 * The Mongo driver connects lazily on the first operation, so this is safe to
 * call during module evaluation (BetterAuth's adapter needs a sync handle).
 * The URI is read lazily so `dotenv` can run first.
 */
function getClient(): MongoClient {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  // Cache the client on globalThis so warm serverless invocations (Vercel)
  // reuse a single connection pool instead of opening one per cold start.
  if (!global.__studiospaceMongoClient) {
    global.__studiospaceMongoClient = new MongoClient(uri, options);
  }
  return global.__studiospaceMongoClient;
}

/** Synchronous DB handle — no connection is opened yet. */
export function getDbSync(): Db {
  return getClient().db(process.env.DATABASE_NAME || "studiospace");
}

/** Async DB handle that eagerly establishes the connection. */
export async function getDb(): Promise<Db> {
  const client = getClient();
  await client.connect();
  return client.db(process.env.DATABASE_NAME || "studiospace");
}
