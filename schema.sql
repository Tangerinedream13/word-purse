-- Word Purse database schema (reference copy).
-- The API creates and updates these tables itself on startup (server/internal/db).
-- To apply by hand: psql -d word_purse -f schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS words (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    term             TEXT NOT NULL,
    pronunciation    TEXT NOT NULL DEFAULT '',     -- how to say it, e.g. "TUH-peez"
    definition       TEXT NOT NULL,
    example_sentence TEXT NOT NULL DEFAULT '',
    origin_story     TEXT NOT NULL DEFAULT '',
    submitted_by     TEXT NOT NULL,
    upvotes          INTEGER NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    edit_token_hash  TEXT NOT NULL DEFAULT '',     -- SHA-256 of the submitter's edit token
    hidden           BOOLEAN NOT NULL DEFAULT false, -- hidden after reports, until the admin reviews it
    CONSTRAINT words_term_unique UNIQUE (term),
    -- Mirrors the limits in server/internal/models/word.go
    CONSTRAINT words_field_lengths CHECK (
        char_length(term) <= 60
        AND char_length(definition) <= 1000
        AND char_length(example_sentence) <= 500
        AND char_length(origin_story) <= 1000
        AND char_length(submitted_by) <= 60
    ),
    CONSTRAINT words_pronunciation_length CHECK (char_length(pronunciation) <= 60)
);

CREATE INDEX IF NOT EXISTS idx_words_term       ON words (LOWER(term));
CREATE INDEX IF NOT EXISTS idx_words_created_at ON words (created_at DESC);

CREATE TABLE IF NOT EXISTS reports (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    word_id       UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    reason        TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
    reporter_hash TEXT NOT NULL,   -- keyed hash of the reporter's IP; no addresses stored
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at   TIMESTAMPTZ      -- set when the admin keeps the word
);

-- One open report per reporter per word.
CREATE UNIQUE INDEX IF NOT EXISTS reports_one_open_per_reporter
    ON reports (word_id, reporter_hash) WHERE resolved_at IS NULL;
