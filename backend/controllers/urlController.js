const urlService = require("../services/urlService");

function handleError(res, error) {
    if ([400, 401, 404, 409].includes(error.statusCode)) {
        return res.status(error.statusCode).json({ error: error.message });
    }

    console.error("URL request failed:", error.message);
    return res.status(500).json({ error: "An internal error occurred." });
}

async function createShortUrl(req, res) {
    try {
        const result = await urlService.createUrl(
            (req.body || {}).longUrl,
            `${req.protocol}://${req.get("host")}`,
            req.user.id
        );
        return res.status(result.created ? 201 : 200).json(result.url);
    } catch (error) {
        return handleError(res, error);
    }
}

async function getMyUrls(req, res) {
    try {
        const urls = await urlService.getUrlsForUser(req.user.id);
        return res.json(urls);
    } catch (error) {
        return handleError(res, error);
    }
}

async function updateUrl(req, res) {
    try {
        const url = await urlService.updateUrl(
            req.params.id,
            (req.body || {}).longUrl,
            req.user.id
        );
        if (!url) {
            return res.status(404).json({ error: "URL not found." });
        }

        return res.json(url);
    } catch (error) {
        return handleError(res, error);
    }
}

async function deleteUrl(req, res) {
    try {
        const deleted = await urlService.deleteUrl(req.params.id, req.user.id);
        if (!deleted) {
            return res.status(404).json({ error: "URL not found." });
        }

        return res.json({ message: "URL deleted successfully." });
    } catch (error) {
        return handleError(res, error);
    }
}

async function redirectShortUrl(req, res) {
    try {
        const originalUrl = await urlService.redirectUrl(req.params.shortCode);
        if (!originalUrl) {
            return res.status(404).json({ error: "Short URL not found." });
        }

        return res.redirect(originalUrl);
    } catch (error) {
        return handleError(res, error);
    }
}

async function getAnalytics(req, res) {
    try {
        const url = await urlService.getUrlAnalytics(req.params.shortCode, req.user.id);
        if (!url) {
            return res.status(404).json({ error: "Short URL not found." });
        }

        return res.json(url);
    } catch (error) {
        return handleError(res, error);
    }
}

module.exports = {
    createShortUrl,
    getMyUrls,
    updateUrl,
    deleteUrl,
    redirectShortUrl,
    getAnalytics
};
