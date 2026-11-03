const express=require("express");
const app=express();
const path=require("path");
const pool = require("./config/db");
const initializeDatabase = require("./config/init-db");
const urlRoutes = require("./routes/urlRoutes");
const urlController = require("./controllers/urlController");

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "..", "views"));

app.use(express.static(path.join(__dirname,"views")));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use("/api/urls", urlRoutes);

app.get("/",(req,res)=>{
    res.render("index");
})

app.post("/", urlController.createFromForm);

app.get("/health",(req,res)=>{
    res.send("Very good health");
})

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