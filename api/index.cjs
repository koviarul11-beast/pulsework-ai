const createApp = require("../backend/app");
const connectDB = require("../backend/config/dbConfig");
const mongoose = require("mongoose");
const { getJwtSecret } = require("../backend/config/authConfig");

process.env.NODE_ENV = process.env.NODE_ENV || "production";

const app = createApp();
let databaseConnection;

async function handler(req, res) {
  try {
    getJwtSecret();

    if (mongoose.connection.readyState !== 1) {
      databaseConnection ||= connectDB();
      await databaseConnection;
    }

    return app(req, res);
  } catch (error) {
    console.error("Vercel API initialization failed:", error);
    return res.status(503).json({
      error: "The API could not connect to its database. Check the deployment environment variables.",
    });
  }
}

module.exports = handler;
