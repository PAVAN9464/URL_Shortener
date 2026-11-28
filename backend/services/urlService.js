const { randomBytes } = require("crypto");
const pool = require("../config/db");

function invalidUrlError(message) {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
}

function parseOriginalUrl(value) {
    if (typeof value !== "string" || !value.trim()) {
        throw invalidUrlError("A longUrl is required.");
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(value.trim());
    } catch {
        throw invalidUrlError("Enter a valid URL.");
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw invalidUrlError("Only HTTP and HTTPS URLs are supported.");
    }

    return parsedUrl.href;
}

function mapUrlRow(row) {
    return {
        id: row.id,
        originalUrl: row.original_url,
        shortCode: row.short_code,
        shortUrl: row.short_url,
        clicks: row.clicks,
        createdAt: row.created_at
    };
}

async function findUrlByOriginalUrl(originalUrl) {
    const result = await pool.query(
        `SELECT id, original_url, short_code, short_url, clicks, created_at
         FROM urls
         WHERE original_url = $1`,
        [originalUrl]
    );

    return result.rows[0] ?? null;
}

async function createUrl(longUrl, baseUrl) {
    const originalUrl = parseOriginalUrl(longUrl);
    const existingUrl = await findUrlByOriginalUrl(originalUrl);

    if (existingUrl) {
        return { url: mapUrlRow(existingUrl), created: false };
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
        const shortCode = randomBytes(6).toString("base64url");
        const shortUrl = `${baseUrl}/${shortCode}`;
        const result = await pool.query(
            `INSERT INTO urls (original_url, short_code, short_url)
             VALUES ($1, $2, $3)
             ON CONFLICT DO NOTHING
             RETURNING id, original_url, short_code, short_url, clicks, created_at`,
            [originalUrl, shortCode, shortUrl]
        );

        if (result.rows[0]) {
            return { url: mapUrlRow(result.rows[0]), created: true };
        }

        const conflictingUrl = await findUrlByOriginalUrl(originalUrl);
        if (conflictingUrl) {
            return { url: mapUrlRow(conflictingUrl), created: false };
        }
    }

    throw new Error("Unable to generate a unique short code.");
}

async function redirectUrl(shortCode) {
    const result = await pool.query(
        `UPDATE urls
         SET clicks = clicks + 1
         WHERE short_code = $1
         RETURNING original_url`,
        [shortCode]
    );

    return result.rows[0]?.original_url ?? null;
}

async function getUrlAnalytics(shortCode) {
    const result = await pool.query(
        `SELECT id, original_url, short_code, short_url, clicks, created_at
         FROM urls
         WHERE short_code = $1`,
        [shortCode]
    );

    return result.rows[0] ? mapUrlRow(result.rows[0]) : null;
}

module.exports = { createUrl, redirectUrl, getUrlAnalytics };
