const { randomBytes } = require("crypto");
const pool = require("../config/db");

function invalidUrlError(message) {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
}

function validateUrlId(id) {
    if (
        typeof id !== "string" ||
        !/^[1-9]\d*$/.test(id) ||
        BigInt(id) > BigInt("9223372036854775807")
    ) {
        throw invalidUrlError("A valid URL id is required.");
    }
}

function duplicateUrlError() {
    const error = new Error("This URL already exists in your account.");
    error.statusCode = 409;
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

async function findUrlByOriginalUrl(originalUrl, userId) {
    const result = await pool.query(
        `SELECT id, original_url, short_code, short_url, clicks, created_at
         FROM urls
         WHERE user_id = $1 AND original_url = $2`,
        [userId, originalUrl]
    );

    return result.rows[0] ?? null;
}

async function createUrl(longUrl, baseUrl, userId) {
    const originalUrl = parseOriginalUrl(longUrl);
    const existingUrl = await findUrlByOriginalUrl(originalUrl, userId);

    if (existingUrl) {
        return { url: mapUrlRow(existingUrl), created: false };
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
        const shortCode = randomBytes(6).toString("base64url");
        const shortUrl = `${baseUrl}/${shortCode}`;
        const result = await pool.query(
            `INSERT INTO urls (original_url, short_code, short_url, user_id)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING
             RETURNING id, original_url, short_code, short_url, clicks, created_at`,
            [originalUrl, shortCode, shortUrl, userId]
        );

        if (result.rows[0]) {
            return { url: mapUrlRow(result.rows[0]), created: true };
        }

        const conflictingUrl = await findUrlByOriginalUrl(originalUrl, userId);
        if (conflictingUrl) {
            return { url: mapUrlRow(conflictingUrl), created: false };
        }
    }

    throw new Error("Unable to generate a unique short code.");
}

async function getUrlsForUser(userId) {
    const result = await pool.query(
        `SELECT id, original_url, short_code, short_url, clicks, created_at
         FROM urls
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC`,
        [userId]
    );

    return result.rows.map(mapUrlRow);
}

async function updateUrl(id, longUrl, userId) {
    validateUrlId(id);
    const originalUrl = parseOriginalUrl(longUrl);
    const ownedUrl = await pool.query(
        `SELECT id
         FROM urls
         WHERE id = $1 AND user_id = $2`,
        [id, userId]
    );
    if (!ownedUrl.rows[0]) {
        return null;
    }

    const duplicateUrl = await pool.query(
        `SELECT id
         FROM urls
         WHERE user_id = $1 AND original_url = $2 AND id <> $3`,
        [userId, originalUrl, id]
    );
    if (duplicateUrl.rows[0]) {
        throw duplicateUrlError();
    }

    let result;
    try {
        result = await pool.query(
            `UPDATE urls
             SET original_url = $1
             WHERE id = $2 AND user_id = $3
             RETURNING id, original_url, short_code, short_url, clicks, created_at`,
            [originalUrl, id, userId]
        );
    } catch (error) {
        if (error.code === "23505") {
            throw duplicateUrlError();
        }
        throw error;
    }

    return result.rows[0] ? mapUrlRow(result.rows[0]) : null;
}

async function deleteUrl(id, userId) {
    validateUrlId(id);
    const result = await pool.query(
        `DELETE FROM urls
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [id, userId]
    );

    return result.rowCount > 0;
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

async function getUrlAnalytics(shortCode, userId) {
    const result = await pool.query(
        `SELECT id, original_url, short_code, short_url, clicks, created_at
         FROM urls
         WHERE short_code = $1 AND user_id = $2`,
        [shortCode, userId]
    );

    return result.rows[0] ? mapUrlRow(result.rows[0]) : null;
}

module.exports = {
    createUrl,
    getUrlsForUser,
    updateUrl,
    deleteUrl,
    redirectUrl,
    getUrlAnalytics
};
