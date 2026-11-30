const authService = require("../services/authService");

function handleError(res, error) {
    if (error.statusCode === 400 || error.statusCode === 401 || error.statusCode === 409) {
        return res.status(error.statusCode).json({ error: error.message });
    }

    console.error("Auth request failed:", error.message);
    return res.status(500).json({ error: "An internal error occurred." });
}

async function register(req, res) {
    try {
        const user = await authService.registerUser(req.body || {});
        return res.status(201).json({
            message: "User registered successfully.",
            user
        });
    } catch (error) {
        return handleError(res, error);
    }
}

async function login(req, res) {
    try {
        const { email, password } = req.body || {};
        const { user, token } = await authService.loginUser({ email, password });

        // Set JWT inside HttpOnly cookie
        res.cookie("token", token, authService.getCookieOptions());

        return res.status(200).json({
            message: "Logged in successfully.",
            user
        });
    } catch (error) {
        return handleError(res, error);
    }
}

async function logout(req, res) {
    res.clearCookie("token", authService.getCookieOptions());
    return res.status(200).json({
        message: "Logged out successfully."
    });
}

async function getMe(req, res) {
    try {
        // req.user.id is securely populated by authenticateToken middleware
        const user = await authService.findUserById(req.user.id);
        if (!user) {
            return res.status(404).json({ error: "User not found." });
        }
        return res.status(200).json({ user });
    } catch (error) {
        return handleError(res, error);
    }
}

module.exports = {
    register,
    login,
    logout,
    getMe
};
