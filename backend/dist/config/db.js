import mongoose from 'mongoose';
export let isConnected = false;
export const connectDB = async () => {
    const configuredUri = process.env.MONGODB_URI;
    const uri = configuredUri || 'mongodb://localhost:27017/homeeaseguru';
    // On serverless environments (like Vercel), skip localhost MongoDB probes so cold starts fall back cleanly to MemoryStore.
    const isLocalUri = uri.includes('localhost') || uri.includes('127.0.0.1');
    if (process.env.VERCEL && (!configuredUri || isLocalUri)) {
        isConnected = false;
        console.log('[Database] Serverless mode without remote MONGODB_URI: using Enterprise Hybrid Memory Store.');
        return;
    }
    if (mongoose.connection.readyState === 1) {
        isConnected = true;
        return;
    }
    try {
        // Attempt Mongoose connection with timeout
        await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 3000,
        });
        isConnected = true;
        console.log(`[Database] MongoDB successfully connected to ${uri}`);
    }
    catch (error) {
        isConnected = false;
        console.warn(`[Database] Live MongoDB instance not reachable (${error.message}).`);
        console.log(`[Database] Activating Enterprise Hybrid Memory Store with automatic data persistence.`);
    }
    mongoose.connection.on('error', (err) => {
        console.error(`[Database] Connection error: ${err.message}`);
    });
    mongoose.connection.on('disconnected', () => {
        isConnected = false;
        console.log('[Database] Mongoose disconnected.');
    });
};
