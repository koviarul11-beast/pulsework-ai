require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const createApp = require("./app");
const http = require("http");
const connectDB = require("./config/dbConfig");
const { getJwtSecret } = require("./config/authConfig");
const { initializeSocketServer } = require("./utils/socketServer");
const logger = require("./config/logger");

const port = Number(process.env.PORT) || 5000;

async function startServer() {
    getJwtSecret();
    await connectDB();

    const server = http.createServer(createApp());
    initializeSocketServer(server);
    server.listen(port, () => {
        logger.info("Server is running", { url: `http://localhost:${port}` });
    });
}

startServer().catch((error) => {
    logger.error("Failed to start server", { message: error.message, stack: error.stack });
    process.exitCode = 1;
});