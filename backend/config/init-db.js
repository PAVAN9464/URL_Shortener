const pool = require("./db");

async function initializeDatabase() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS urls (
            id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            original_url TEXT NOT NULL,
            short_code VARCHAR(12) NOT NULL UNIQUE,
            short_url TEXT NOT NULL,
            clicks INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const duplicates = await pool.query(`
        SELECT COUNT(*)::int AS duplicate_groups
        FROM (
            SELECT original_url
            FROM urls
            GROUP BY original_url
            HAVING COUNT(*) > 1
        ) AS duplicate_urls
    `);

    if (duplicates.rows[0].duplicate_groups > 0) {
        throw new Error(
            `Cannot add the original_url unique constraint: found ${duplicates.rows[0].duplicate_groups} duplicate URL group(s). Resolve them without removing active short links, then restart the server.`
        );
    }

    const constraint = await pool.query(`
        SELECT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conrelid = 'urls'::regclass
              AND contype = 'u'
              AND pg_get_constraintdef(oid) = 'UNIQUE (original_url)'
        ) AS exists
    `);

    if (!constraint.rows[0].exists) {
        await pool.query(`
            ALTER TABLE urls
            ADD CONSTRAINT urls_original_url_key UNIQUE (original_url)
        `);
    }
}

module.exports = initializeDatabase;
