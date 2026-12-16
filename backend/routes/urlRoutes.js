const express = require("express");
const {
    createShortUrl,
    getAnalytics,
    getMyUrls,
    updateUrl,
    deleteUrl
} = require("../controllers/urlController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", authenticateToken, createShortUrl);
router.get("/my-urls", authenticateToken, getMyUrls);
router.put("/:id", authenticateToken, updateUrl);
router.delete("/:id", authenticateToken, deleteUrl);
router.get("/:shortCode", authenticateToken, getAnalytics);

module.exports = router;
