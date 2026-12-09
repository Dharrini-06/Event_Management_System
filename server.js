require("dotenv").config();

const express = require("express");
const connectDB = require("./backend/config/db");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json({ limit: "10kb" }));

app.use("/api/auth", require("./Routes/authRoutes"));
app.use("/api/events", require("./Routes/EventRoutes"));
app.use("/api/registrations", require("./Routes/RegistrationRoutes"));

app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    console.error(error);
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
        ? error.status
        : 500;

    return res.status(status).json({
        message: status === 500 ? "Internal server error" : error.message
    });
});

const startServer = async () => {
    await connectDB();
    return app.listen(PORT, () => {
        console.log(`Event Management API listening on port ${PORT}`);
    });
};

if (require.main === module) {
    startServer().catch((error) => {
        console.error("Server startup failed:", error);
        process.exitCode = 1;
    });
}

module.exports = app;