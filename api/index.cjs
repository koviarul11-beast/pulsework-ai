const createApp = require("../backend/app");

process.env.NODE_ENV = process.env.NODE_ENV || "production";

const app = createApp();

module.exports = app;
