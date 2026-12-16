-- Migration: 001_create_users_and_add_user_id_to_urls.sql
-- Description: Creates the users table and associates urls with users via user_id

BEGIN;

-- 1. Create the users table for authentication
CREATE TABLE IF NOT EXISTS users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Add user_id column to urls table if it doesn't already exist
-- Nullable to preserve all existing records and allow optional anonymous shortening
ALTER TABLE urls
ADD COLUMN IF NOT EXISTS user_id BIGINT;

-- A URL may be shortened once per user while retaining existing anonymous rows.
ALTER TABLE urls
DROP CONSTRAINT IF EXISTS urls_original_url_key;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'urls'::regclass
          AND contype = 'u'
          AND pg_get_constraintdef(oid) = 'UNIQUE (user_id, original_url)'
    ) THEN
        ALTER TABLE urls
        ADD CONSTRAINT urls_user_id_original_url_key
        UNIQUE (user_id, original_url);
    END IF;
END $$;

-- 3. Add foreign key constraint linking urls.user_id to users.id
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'urls'::regclass
          AND contype = 'f'
          AND conname = 'fk_urls_user_id'
    ) THEN
        ALTER TABLE urls
        ADD CONSTRAINT fk_urls_user_id
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE SET NULL;
    END IF;
END $$;

-- 4. Create an index on urls(user_id) for fast user dashboard lookups
CREATE INDEX IF NOT EXISTS idx_urls_user_id ON urls(user_id);

COMMIT;
