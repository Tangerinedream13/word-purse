package db

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/lib/pq"
)

func Connect() *sql.DB {
	connStr := os.Getenv("DATABASE_URL")
	if connStr == "" {
		connStr = fmt.Sprintf(
			"postgres://%s:%s@%s:%s/%s?sslmode=%s",
			os.Getenv("DB_USER"),
			os.Getenv("DB_PASSWORD"),
			os.Getenv("DB_HOST"),
			os.Getenv("DB_PORT"),
			os.Getenv("DB_NAME"),
			os.Getenv("DB_SSLMODE"),
		)
	}

	db, err := sql.Open("postgres", connStr)
	if err != nil {
		log.Fatalf("failed to open db: %v", err)
	}

	if err := db.Ping(); err != nil {
		log.Fatalf("failed to connect to db: %v", err)
	}

	log.Println("connected to database")
	return db
}

func Migrate(db *sql.DB) {
	query := `
	CREATE EXTENSION IF NOT EXISTS "pgcrypto";

	CREATE TABLE IF NOT EXISTS words (
		id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
		term            TEXT NOT NULL,
		definition      TEXT NOT NULL,
		example_sentence TEXT NOT NULL DEFAULT '',
		origin_story    TEXT NOT NULL DEFAULT '',
		submitted_by    TEXT NOT NULL,
		upvotes         INTEGER NOT NULL DEFAULT 0,
		created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
		CONSTRAINT words_term_unique UNIQUE (term)
	);

	-- SHA-256 hex of the submitter's edit token; '' means only the admin can edit.
	ALTER TABLE words ADD COLUMN IF NOT EXISTS edit_token_hash TEXT NOT NULL DEFAULT '';

	CREATE INDEX IF NOT EXISTS idx_words_term ON words (LOWER(term));
	CREATE INDEX IF NOT EXISTS idx_words_created_at ON words (created_at DESC);

	-- Hidden words (reported enough times, awaiting admin review) are invisible
	-- to everyone but the admin.
	ALTER TABLE words ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false;

	-- Length limits, mirroring models.Max*. NOT VALID: enforced for new and
	-- edited rows without re-checking old ones, so a deploy can never fail here.
	DO $$
	BEGIN
		IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'words_field_lengths') THEN
			ALTER TABLE words ADD CONSTRAINT words_field_lengths CHECK (
				char_length(term) <= 60
				AND char_length(definition) <= 1000
				AND char_length(example_sentence) <= 500
				AND char_length(origin_story) <= 1000
				AND char_length(submitted_by) <= 60
			) NOT VALID;
		END IF;
	END $$;

	-- How to say the word, spelled out (e.g. "tuh-pies"). Optional.
	ALTER TABLE words ADD COLUMN IF NOT EXISTS pronunciation TEXT NOT NULL DEFAULT '';
	DO $$
	BEGIN
		IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'words_pronunciation_length') THEN
			ALTER TABLE words ADD CONSTRAINT words_pronunciation_length
				CHECK (char_length(pronunciation) <= 60) NOT VALID;
		END IF;
	END $$;

	CREATE TABLE IF NOT EXISTS reports (
		id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
		word_id       UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
		reason        TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
		-- Keyed hash of the reporter's IP: counts distinct reporters without
		-- storing anyone's address.
		reporter_hash TEXT NOT NULL,
		created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
		resolved_at   TIMESTAMPTZ
	);
	-- One open report per reporter per word.
	CREATE UNIQUE INDEX IF NOT EXISTS reports_one_open_per_reporter
		ON reports (word_id, reporter_hash) WHERE resolved_at IS NULL;
	`

	if _, err := db.Exec(query); err != nil {
		log.Fatalf("migration failed: %v", err)
	}

	log.Println("database migrated")
}
