require("dotenv").config();

const express = require("express");
const cors = require("cors");
const app = express();

const employeeRoutes = require("./routes/employeeRoutes");
const connectDB = require("./config/dbConfig");

const port = process.env.PORT || 3000;

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

app.use("/api/employees", employeeRoutes);

async function startServer() {
    await connectDB();

    app.listen(port, () => {
        console.log(`Server is running on http://localhost:${port}`);
    });
}

startServer().catch((error) => {
    console.error("Failed to start server:", error);
    process.exitCode = 1;
});