const express = require("express");
const { register, login, logout, getMe } = require("../controllers/authController");
const { authenticateToken } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);

// Protected route demonstrating authenticateToken middleware
router.get("/me", authenticateToken, getMe);

module.exports = router;
