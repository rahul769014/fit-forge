import mongoose from 'mongoose';

mongoose.set('strictQuery', true);

export async function connectDatabase(mongodbUri) {
  if (!mongodbUri) {
    mongoose.set('bufferCommands', false);
    return { connected: false, reason: 'MONGODB_URI is not configured yet' };
  }

  try {
    await mongoose.connect(mongodbUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    console.log('MongoDB connected successfully.');
    return { connected: true };
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    throw error;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
