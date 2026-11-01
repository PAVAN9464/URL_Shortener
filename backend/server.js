const express=require("express");
const app=express();
const path=require("path");
const dotenv=require("dotenv");

dotenv.config();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "..", "views"));

const urls = new Map();
let nextId = 1;

app.use(express.static(path.join(__dirname,"views")));
app.use(express.urlencoded({ extended: false }));

app.get("/",(req,res)=>{
    res.render("index");
})

app.post("/",(req,res)=>{
    const { longUrl } = req.body;

    if (typeof longUrl !== "string" || !longUrl.trim()) {
        return res.status(400).json({ error: "A longUrl is required." });
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(longUrl);
        console.log(parsedUrl);
    } catch {
        return res.status(400).json({ error: "Enter a valid URL." });
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        return res.status(400).json({ error: "Only HTTP and HTTPS URLs are supported." });
    }

    const shortCode = Buffer.from(String(nextId++)).toString("base64url");
    urls.set(shortCode, parsedUrl.href);
    const shortUrl = `${req.protocol}://${req.get("host")}/${shortCode}`;

    res.render("index", { shortUrl });
});

app.get("/health",(req,res)=>{
    res.send("Very good health");
})

app.get("/:shortCode",(req,res)=>{
    const longUrl = urls.get(req.params.shortCode);

    if (!longUrl) {
        return res.status(404).json({ error: "Short URL not found." });
    }

    res.redirect(longUrl);
})
console.log(urls);

app.listen("8080", ()=>{
    console.log("Listening on port 8080");
})