import mongoose from 'mongoose';

export async function runInTransaction(callback) {
  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(() => callback(session));
  } finally {
    await session.endSession();
  }
}
