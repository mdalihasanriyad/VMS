import mongoose from 'mongoose';
// Cached on globalThis so warm serverless invocations reuse one connection
const cache = (globalThis.mongo ??= { promise: null });
export async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  cache.promise ??= mongoose.connect(process.env.MONGODB_URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 })
    .then(async (m) => { await Promise.all(Object.values(m.models).map((x) => x.init())); return m; })
    .catch((e) => { cache.promise = null; throw e; });
  return cache.promise;
}
