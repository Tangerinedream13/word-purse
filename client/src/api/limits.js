// Field limits in characters. Mirrors models.Max* in server/internal/models/word.go,
// which is what's actually enforced.
export const LIMITS = {
  term: 60,
  pronunciation: 60,
  definition: 1000,
  example_sentence: 500,
  origin_story: 1000,
  submitted_by: 60,
  reason: 500,
  search: 100,
}
