package models

import (
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

type Word struct {
	ID              string    `json:"id" db:"id"`
	Term            string    `json:"term" db:"term"`
	Pronunciation   string    `json:"pronunciation" db:"pronunciation"`
	Definition      string    `json:"definition" db:"definition"`
	ExampleSentence string    `json:"example_sentence" db:"example_sentence"`
	OriginStory     string    `json:"origin_story" db:"origin_story"`
	SubmittedBy     string    `json:"submitted_by" db:"submitted_by"`
	Upvotes         int       `json:"upvotes" db:"upvotes"`
	CreatedAt       time.Time `json:"created_at" db:"created_at"`
	// Hidden is only sent to the admin; hidden words are invisible to everyone else.
	Hidden bool `json:"hidden,omitempty" db:"hidden"`
}

// CreateWordResponse is returned only from create. EditToken is shown once;
// the server keeps just its hash.
type CreateWordResponse struct {
	Word
	EditToken string `json:"edit_token"`
}

type UpdateWordRequest = CreateWordRequest

type CreateWordRequest struct {
	Term            string `json:"term"`
	Pronunciation   string `json:"pronunciation"`
	Definition      string `json:"definition"`
	ExampleSentence string `json:"example_sentence"`
	OriginStory     string `json:"origin_story"`
	SubmittedBy     string `json:"submitted_by"`
}

// Field limits, in characters. The client mirrors these in src/api/limits.js
// and the database enforces them too (see db.Migrate).
const (
	MaxTerm            = 60
	MaxPronunciation   = 60
	MaxDefinition      = 1000
	MaxExampleSentence = 500
	MaxOriginStory     = 1000
	MaxSubmittedBy     = 60
	MaxReportReason    = 500
	MaxSearchQuery     = 100
)

type field struct {
	label    string
	value    *string
	max      int
	required bool
}

func (r *CreateWordRequest) fields() []field {
	return []field{
		{"The word", &r.Term, MaxTerm, true},
		{"The pronunciation", &r.Pronunciation, MaxPronunciation, false},
		{"The definition", &r.Definition, MaxDefinition, true},
		{"The example sentence", &r.ExampleSentence, MaxExampleSentence, false},
		{"The origin story", &r.OriginStory, MaxOriginStory, false},
		{"Your name", &r.SubmittedBy, MaxSubmittedBy, true},
	}
}

// Normalize trims surrounding whitespace and checks required fields, lengths,
// and characters. The error message is safe to show to the visitor.
func (r *CreateWordRequest) Normalize() error {
	for _, f := range r.fields() {
		*f.value = strings.TrimSpace(*f.value)
		if err := CheckText(f.label, *f.value, f.max, f.required); err != nil {
			return err
		}
	}
	return nil
}

// Texts returns every user-written field, for content checks.
func (r *CreateWordRequest) Texts() []string {
	return []string{r.Term, r.Pronunciation, r.Definition, r.ExampleSentence, r.OriginStory, r.SubmittedBy}
}

// CheckText validates one already-trimmed piece of user text.
func CheckText(label, s string, max int, required bool) error {
	if required && s == "" {
		return fmt.Errorf("%s is required.", label)
	}
	if !utf8.ValidString(s) {
		return fmt.Errorf("%s contains characters we can't read.", label)
	}
	if n := utf8.RuneCountInString(s); n > max {
		return fmt.Errorf("%s can be at most %d characters (it's %d).", label, max, n)
	}
	for _, ch := range s {
		// Control characters (NUL breaks Postgres; others are invisible mischief),
		// except ordinary line breaks and tabs in longer text.
		if ch < 0x20 && ch != '\n' && ch != '\r' && ch != '\t' || ch == 0x7f {
			return fmt.Errorf("%s contains characters that aren't allowed.", label)
		}
	}
	return nil
}

var ErrNoQuery = errors.New("Please enter something to search for.")
