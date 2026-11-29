const express = require("express");
const cookieParser = require("cookie-parser");
const pool = require("./config/db");
const initializeDatabase = require("./config/init-db");
const authRoutes = require("./routes/authRoutes");
const urlRoutes = require("./routes/urlRoutes");
const urlController = require("./controllers/urlController");

const app = express();

// Enable CORS with Credentials for HttpOnly cookies
app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
        res.header("Access-Control-Allow-Origin", origin);
    } else {
        res.header("Access-Control-Allow-Origin", "*");
    }
    res.header("Access-Control-Allow-Credentials", "true");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    if (req.method === "OPTIONS") {
        return res.sendStatus(200);
    }
    next();
});

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use("/api/auth", authRoutes);
app.use("/api/urls", urlRoutes);

app.get("/health", (req, res) => {
    res.send("Very good health");
});

app.get("/:shortCode", urlController.redirectShortUrl);
async function startServer() {
    try {
        await initializeDatabase();
        app.listen(8080, () => {
            console.log("Listening on port 8080");
        });
    } catch (error) {
        console.error("Unable to initialize the database:", error.message);
        try {
            await pool.end();
        } catch (closeError) {
            console.error("Unable to close the database pool:", closeError.message);
        }
        process.exitCode = 1;
    }
}

startServer();