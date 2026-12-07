require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const createApp = require("./app");
const connectDB = require("./config/dbConfig");
const { getJwtSecret } = require("./config/authConfig");

const port = Number(process.env.PORT) || 5000;

async function startServer() {
    getJwtSecret();
    await connectDB();

    const app = createApp();
    app.listen(port, () => {
        console.log(`Server is running on http://localhost:${port}`);
    });
}

startServer().catch((error) => {
    console.error("Failed to start server:", error);
    process.exitCode = 1;
});