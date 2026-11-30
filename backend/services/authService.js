const path = require("path");
const dotenv = require("dotenv");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validationError(message, statusCode = 400) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function authError(message = "Invalid email or password.") {
    const error = new Error(message);
    error.statusCode = 401;
    return error;
}

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET is not configured in environment variables.");
    }
    return secret;
}

function getCookieOptions() {
    const isProduction = process.env.NODE_ENV === "production";
    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        maxAge: 24 * 60 * 60 * 1000 // 24 hours in milliseconds
    };
}

function generateToken(userId) {
    const secret = getJwtSecret();
    const expiresIn = process.env.JWT_EXPIRES_IN || "24h";

    // Minimal non-sensitive payload
    return jwt.sign({ userId }, secret, { expiresIn });
}

function validateRegistrationInput({ name, email, password }) {
    if (typeof name !== "string" || !name.trim()) {
        throw validationError("Name is required.");
    }
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
        throw validationError("Name must be between 2 and 100 characters long.");
    }

    if (typeof email !== "string" || !email.trim()) {
        throw validationError("Email is required.");
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail) || normalizedEmail.length > 255) {
        throw validationError("Please provide a valid email address.");
    }

    if (typeof password !== "string" || !password) {
        throw validationError("Password is required.");
    }
    if (password.length < 8) {
        throw validationError("Password must be at least 8 characters long.");
    }
    if (password.length > 128) {
        throw validationError("Password must not exceed 128 characters.");
    }
    const hasLetter = /[A-Za-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    if (!hasLetter || !hasNumber) {
        throw validationError("Password must contain at least one letter and one number.");
    }

    return {
        name: trimmedName,
        email: normalizedEmail,
        password
    };
}

function mapUserRow(row) {
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

async function findUserByEmail(email) {
    const result = await pool.query(
        `SELECT id, name, email, created_at, updated_at
         FROM users
         WHERE email = $1`,
        [email]
    );

    return result.rows[0] ? mapUserRow(result.rows[0]) : null;
}

async function findUserWithPasswordByEmail(email) {
    const result = await pool.query(
        `SELECT id, name, email, password_hash, created_at, updated_at
         FROM users
         WHERE email = $1`,
        [email]
    );

    return result.rows[0] || null;
}

async function registerUser(input) {
    const { name, email, password } = validateRegistrationInput(input);

    // Check if email is already registered
    const existingUser = await findUserByEmail(email);
    if (existingUser) {
        throw validationError("An account with this email already exists.", 409);
    }

    // Hash password with bcrypt before database insertion
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    try {
        const result = await pool.query(
            `INSERT INTO users (name, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, name, email, created_at, updated_at`,
            [name, email, passwordHash]
        );

        return mapUserRow(result.rows[0]);
    } catch (dbError) {
        if (dbError.code === "23505") {
            throw validationError("An account with this email already exists.", 409);
        }
        throw dbError;
    }
}

async function loginUser({ email, password }) {
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
        throw validationError("Email and password are required.", 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await findUserWithPasswordByEmail(normalizedEmail);

    if (!user) {
        // Return 401 without revealing whether the email exists
        throw authError();
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
        // Return 401 without revealing whether the email exists
        throw authError();
    }

    const token = generateToken(user.id);
    const sanitizedUser = mapUserRow(user);

    return {
        user: sanitizedUser,
        token
    };
}

async function findUserById(id) {
    const result = await pool.query(
        `SELECT id, name, email, created_at, updated_at
         FROM users
         WHERE id = $1`,
        [id]
    );

    return result.rows[0] ? mapUserRow(result.rows[0]) : null;
}

module.exports = {
    registerUser,
    loginUser,
    findUserByEmail,
    findUserById,
    getCookieOptions
};
