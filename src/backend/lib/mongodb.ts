import mongoose from "mongoose";

declare global {
    var pendingMongoConnections: WeakMap<mongoose.Connection, Promise<typeof mongoose>> | undefined;
}

// Dev reloads can replace Mongoose while keeping global state. Only share
// pending work with models bound to the same connection.
const pending = global.pendingMongoConnections ??= new WeakMap<mongoose.Connection, Promise<typeof mongoose>>();

export async function connectDB(): Promise<typeof mongoose> {
    const connection = mongoose.connection;
    const connecting = pending.get(connection);
    if (connecting) return connecting;
    if (connection.readyState === mongoose.ConnectionStates.connected) return mongoose;

    const uri = process.env.MONGODB_URI;
    if (!uri) {
        throw new Error("MONGODB_URI is required to connect to MongoDB");
    }

    const promise = mongoose.connect(uri, { bufferCommands: false });
    pending.set(connection, promise);
    try {
        return await promise;
    } finally {
        pending.delete(connection);
    }
}
