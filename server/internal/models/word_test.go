package models

import (
	"strings"
	"testing"
)

func valid() CreateWordRequest {
	return CreateWordRequest{Term: "Musculitis", Definition: "A sore forearm.", SubmittedBy: "Sarah"}
}

func TestNormalizeTrimsAndAccepts(t *testing.T) {
	r := valid()
	r.Term = "  Musculitis \n"
	if err := r.Normalize(); err != nil {
		t.Fatalf("valid word rejected: %v", err)
	}
	if r.Term != "Musculitis" {
		t.Fatalf("term not trimmed: %q", r.Term)
	}
}

func TestNormalizeRejects(t *testing.T) {
	cases := map[string]func(*CreateWordRequest){
		"missing term":            func(r *CreateWordRequest) { r.Term = "" },
		"whitespace-only term":    func(r *CreateWordRequest) { r.Term = "   " },
		"missing definition":      func(r *CreateWordRequest) { r.Definition = "" },
		"missing name":            func(r *CreateWordRequest) { r.SubmittedBy = " \t" },
		"term too long":           func(r *CreateWordRequest) { r.Term = strings.Repeat("a", MaxTerm+1) },
		"definition too long":     func(r *CreateWordRequest) { r.Definition = strings.Repeat("a", MaxDefinition+1) },
		"sentence too long":       func(r *CreateWordRequest) { r.ExampleSentence = strings.Repeat("a", MaxExampleSentence+1) },
		"origin too long":         func(r *CreateWordRequest) { r.OriginStory = strings.Repeat("a", MaxOriginStory+1) },
		"name too long":           func(r *CreateWordRequest) { r.SubmittedBy = strings.Repeat("a", MaxSubmittedBy+1) },
		"pronunciation too long":  func(r *CreateWordRequest) { r.Pronunciation = strings.Repeat("a", MaxPronunciation+1) },
		"NUL byte":                func(r *CreateWordRequest) { r.Definition = "bad\x00text" },
		"other control character": func(r *CreateWordRequest) { r.Term = "bell\x07" },
		"invalid UTF-8":           func(r *CreateWordRequest) { r.Term = "bad\xff" },
	}
	for name, mutate := range cases {
		t.Run(name, func(t *testing.T) {
			r := valid()
			mutate(&r)
			if err := r.Normalize(); err == nil {
				t.Fatal("expected an error, got none")
			}
		})
	}
}

func TestLimitsCountCharactersNotBytes(t *testing.T) {
	r := valid()
	r.Term = strings.Repeat("é", MaxTerm) // 2 bytes each, but MaxTerm characters
	if err := r.Normalize(); err != nil {
		t.Fatalf("accented word at the limit rejected: %v", err)
	}
}

func TestLineBreaksAllowedInLongText(t *testing.T) {
	r := valid()
	r.OriginStory = "Line one.\nLine two.\r\n\tIndented."
	if err := r.Normalize(); err != nil {
		t.Fatalf("line breaks rejected: %v", err)
	}
}
