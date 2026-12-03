// Package moderation keeps Word Purse "clever, never crude": a first-line
// filter for vulgar words and slurs. It is deliberately simple. Anything it
// misses can be reported by visitors and reviewed by the admin.
package moderation

import (
	"strings"
	"unicode"
)

// blockedWords match whole words only, so "Scunthorpe", "assassin", and
// "cocktail" pass.
var blockedWords = set(
	"ass", "asses", "asshole", "assholes", "arse", "arsehole",
	"bitch", "bitches", "bitchy", "bastard", "bastards",
	"cock", "cocks", "cocksucker", "dickhead", "dildo", "jizz",
	"porn", "porno", "pussy", "pussies", "slut", "sluts", "slutty",
	"whore", "whores", "tits", "titties", "twat", "wank", "wanker",
	"boner", "blowjob", "handjob", "rimjob", "bollocks",
	// Slurs
	"nigger", "niggers", "nigga", "niggas", "faggot", "faggots", "fag", "fags",
	"retard", "retards", "retarded", "chink", "chinks", "spic", "spics",
	"kike", "kikes", "tranny", "trannies", "wetback", "gook",
	// Left out on purpose: words that are also common names or innocent words
	// (e.g. "dick", "dyke", "cum"). Reports catch misuse of those.
)

// blockedStems match the start of a word, catching "fucking", "shitty", etc.
// None start an innocent English word.
var blockedStems = []string{"fuck", "shit", "cunt", "motherfuck", "bullshit", "horseshit", "dipshit", "jackass", "dumbass", "smartass", "badass"}

func set(words ...string) map[string]bool {
	m := make(map[string]bool, len(words))
	for _, w := range words {
		m[w] = true
	}
	return m
}

// Look-alike characters people use to slip past filters.
var lookalikes = strings.NewReplacer(
	"0", "o", "1", "i", "3", "e", "4", "a", "5", "s", "7", "t",
	"@", "a", "$", "s", "!", "i", "|", "i", "+", "t",
)

// IsInappropriate reports whether any of the texts contains a blocked word.
func IsInappropriate(texts ...string) bool {
	for _, t := range texts {
		for _, word := range words(t) {
			if blocked(word) {
				return true
			}
		}
	}
	return false
}

// words lowercases, swaps look-alikes, and splits on anything that isn't a
// letter or the in-word masking characters "*" and ".", so "f*ck" and
// "s.h.i.t" stay together.
func words(text string) []string {
	text = lookalikes.Replace(strings.ToLower(text))
	return strings.FieldsFunc(text, func(r rune) bool {
		return !unicode.IsLetter(r) && r != '*' && r != '.'
	})
}

func blocked(word string) bool {
	plain := strings.Trim(strings.ReplaceAll(word, ".", ""), "*")
	for _, w := range []string{plain, squeeze(plain)} {
		if w == "" {
			continue
		}
		if blockedWords[w] {
			return true
		}
		for _, stem := range blockedStems {
			if strings.HasPrefix(w, stem) {
				return true
			}
		}
	}
	// "f*ck", "sh*t": a masked word whose visible letters line up with a stem.
	if strings.Contains(plain, "*") {
		for _, stem := range blockedStems {
			if maskedMatch(plain, stem) {
				return true
			}
		}
	}
	return false
}

// squeeze collapses runs of three or more of the same letter: "fuuuck" -> "fuck".
// Ordinary double letters are left alone, so "shiitake" doesn't become "shitake".
func squeeze(s string) string {
	r := []rune(s)
	var b strings.Builder
	for i := 0; i < len(r); {
		j := i
		for j < len(r) && r[j] == r[i] {
			j++
		}
		if j-i >= 3 {
			b.WriteRune(r[i])
		} else {
			b.WriteString(string(r[i:j]))
		}
		i = j
	}
	return b.String()
}

// maskedMatch reports whether word starts with stem, with "*" standing in for
// any one letter: "f*ck" matches "fuck", "sh*tty" matches "shit".
func maskedMatch(word, stem string) bool {
	w, s := []rune(word), []rune(stem)
	if len(w) < len(s) {
		return false
	}
	stars := 0
	for i := range s {
		if w[i] == '*' {
			stars++
			continue
		}
		if w[i] != s[i] {
			return false
		}
	}
	return stars > 0 && stars < len(s)
}
