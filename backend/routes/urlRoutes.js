const express = require("express");
const {
    createShortUrl,
    getAnalytics
} = require("../controllers/urlController");

const router = express.Router();

router.post("/", createShortUrl);
router.get("/:shortCode", getAnalytics);

module.exports = router;
