package moderation

import "testing"

func TestBlocksCrudeWords(t *testing.T) {
	for _, s := range []string{
		"what the fuck",
		"Fucking brilliant",
		"FUCK",
		"this is shitty",
		"total bullshit",
		"you ass",
		"sh1t happens",
		"f*ck that",
		"sh*tty day",
		"fuuuuck",
		"s.h.i.t",
		"$hit",
		"a bitch of a day",
	} {
		if !IsInappropriate(s) {
			t.Errorf("not blocked: %q", s)
		}
	}
}

func TestAllowsInnocentWords(t *testing.T) {
	for _, s := range []string{
		"Scunthorpe",
		"an assassin's assessment",
		"a classic cocktail",
		"Shiitake mushrooms",
		"Musculitis",
		"Bull Shot",
		"A polite shorthand for a bull-you-know-what shot.",
		"Mind Palace",
		"Grass, glass, and brass",
		"the cockpit",
		"Dick Van Dyke's bass",
		"Pass the passport",
		"Spintinuation",
		"Hancock",
		"Shuttlecock",
		"one * two",
		"3.14159",
		"",
	} {
		if IsInappropriate(s) {
			t.Errorf("wrongly blocked: %q", s)
		}
	}
}

func TestChecksEveryField(t *testing.T) {
	if !IsInappropriate("Fine term", "fine definition", "but a shitty sentence") {
		t.Fatal("bad word in a later field was missed")
	}
}
