const pool = require("./db");

async function initializeDatabase() {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        // 1. Ensure urls table exists
        await client.query(`
            CREATE TABLE IF NOT EXISTS urls (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                original_url TEXT NOT NULL,
                short_code VARCHAR(12) NOT NULL UNIQUE,
                short_url TEXT NOT NULL,
                clicks INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Check original_url unique constraint
        const duplicates = await client.query(`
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

        const constraint = await client.query(`
            SELECT EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conrelid = 'urls'::regclass
                  AND contype = 'u'
                  AND pg_get_constraintdef(oid) = 'UNIQUE (original_url)'
            ) AS exists
        `);

        if (!constraint.rows[0].exists) {
            await client.query(`
                ALTER TABLE urls
                ADD CONSTRAINT urls_original_url_key UNIQUE (original_url)
            `);
        }

        // 2. Create users table for authentication
        await client.query(`
            CREATE TABLE IF NOT EXISTS users (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // 3. Add user_id column to urls (nullable to preserve all existing URLs)
        await client.query(`
            ALTER TABLE urls
            ADD COLUMN IF NOT EXISTS user_id BIGINT
        `);

        // 4. Add foreign key constraint fk_urls_user_id
        const fkCheck = await client.query(`
            SELECT EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conrelid = 'urls'::regclass
                  AND contype = 'f'
                  AND conname = 'fk_urls_user_id'
            ) AS exists
        `);

        if (!fkCheck.rows[0].exists) {
            await client.query(`
                ALTER TABLE urls
                ADD CONSTRAINT fk_urls_user_id
                FOREIGN KEY (user_id) REFERENCES users(id)
                ON DELETE SET NULL
            `);
        }

        // 5. Index on urls(user_id) for fast lookup of a user's URLs
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_urls_user_id ON urls(user_id)
        `);

        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

module.exports = initializeDatabase;
