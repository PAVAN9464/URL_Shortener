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
}

module.exports = initializeDatabase;
