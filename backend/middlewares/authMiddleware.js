const jwt = require("jsonwebtoken");

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET is not configured in environment variables.");
    }
    return secret;
}

/**
 * Reusable JWT Authentication Middleware
 * 
 * Extracts JWT from HttpOnly cookie (or Bearer header fallback),
 * verifies signature and expiration, and attaches verified identity to req.user.
 */
function authenticateToken(req, res, next) {
    // 1. Extract token from HttpOnly cookie (or Authorization Bearer header fallback)
    let token = req.cookies?.token;

    if (!token && req.headers?.authorization) {
        const authHeader = req.headers.authorization;
        if (authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7).trim();
        }
    }

    // 2. Handle missing token
    if (!token) {
        return res.status(401).json({
            error: "Authentication required. Please log in."
        });
    }

    // 3. Verify token and extract identity
    try {
        const secret = getJwtSecret();
        const decoded = jwt.verify(token, secret);

        if (!decoded || !decoded.userId) {
            return res.status(401).json({
                error: "Invalid token payload. Authentication failed."
            });
        }

        // 4. Attach verified user identity to req.user
        // Never trust client-supplied user IDs; identity is strictly derived from the verified JWT
        req.user = {
            id: String(decoded.userId)
        };

        return next();
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            return res.status(401).json({
                error: "Session expired. Please log in again."
            });
        }

        return res.status(401).json({
            error: "Invalid or malformed token. Authentication failed."
        });
    }
}

module.exports = {
    authenticateToken
};
