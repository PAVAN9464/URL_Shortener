const urlService = require("../services/urlService");

function handleError(res, error) {
    if (error.statusCode === 400) {
        return res.status(400).json({ error: error.message });
    }

    console.error("URL request failed:", error.message);
    return res.status(500).json({ error: "An internal error occurred." });
}

async function createShortUrl(req, res) {
    try {
        const url = await urlService.createUrl(
            req.body.longUrl,
            `${req.protocol}://${req.get("host")}`
        );
        return res.status(201).json(url);
    } catch (error) {
        return handleError(res, error);
    }
}

async function createFromForm(req, res) {
    try {
        const url = await urlService.createUrl(
            req.body.longUrl,
            `${req.protocol}://${req.get("host")}`
        );
        return res.render("index", { shortUrl: url.shortUrl });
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
        const url = await urlService.getUrlAnalytics(req.params.shortCode);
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
    createFromForm,
    redirectShortUrl,
    getAnalytics
};
