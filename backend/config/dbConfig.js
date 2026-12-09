const mongoose = require("mongoose");
const logger = require("./logger");

const connectDB = async () => {
    const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/pulsework-ai";
    const conn = await mongoose.connect(mongoUri);

    logger.info("MongoDB connected", { database: conn.connection.name });
    return conn;
};

module.exports = connectDB;