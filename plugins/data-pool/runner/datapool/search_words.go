package datapool

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// A search brings the documents that may answer and then orders them together
// (rank.go). Two lookups bring them: one for the query as one run of text, or
// similar to a title; one for its words, since a question is
// on no page as asked: "how much does a plan cost each month" is on no price
// page in those words. Neither alone is the answer: a title that is a little
// alike must not hide the page that says it.

const (
	// maxSearchWords bounds the words one search looks up; the first ones win.
	maxSearchWords = 16
	// wordCandidates is how many documents each lookup hands over to be ranked;
	// by words, the short ones first among equals: a long one holds more words
	// by chance.
	wordCandidates = 100
)

// searchWords is the distinct words of a normalized query that are looked up.
// Han and kana have no spaces, so their pairs are the words; a pair of hiragana
// alone is grammar and says nothing.
func searchWords(terms string) []string {
	var out []string
	add := func(w string) {
		if !slices.Contains(out, w) && len(out) < maxSearchWords {
			out = append(out, w)
		}
	}
	for _, w := range strings.FieldsFunc(terms, notWordRune) {
		r := []rune(w)
		if !slices.ContainsFunc(r, unspaced) {
			if len(r) >= 3 {
				add(w)
			}
			continue
		}
		for i := 0; i+2 <= len(r); i++ {
			if unspaced(r[i]) && unspaced(r[i+1]) && !(unicode.Is(unicode.Hiragana, r[i]) && unicode.Is(unicode.Hiragana, r[i+1])) {
				add(string(r[i : i+2]))
			}
		}
	}
	return out
}

// wordsNeeded is how many of n query words a document must hold: half of them,
// and of several never just one, which says nothing about what was asked.
func wordsNeeded(n int) int { return min(n, max(2, (n+1)/2)) }

const (
	// prefixRunes is how long a query word must be for a longer word that starts
	// with it to count as it (matchTerm): "chapter" for "chapters", never "gia"
	// for "giao".
	prefixRunes = 4
	// typoRunes is how long it must be to be found with a letter wrong: shorter
	// ones are too close to other words ("thanh" and "thang").
	typoRunes = 6
	// typoSimilar is how alike, by pg_trgm's measure, a word with a typo is.
	typoSimilar = 0.45
)

// wordsHeld counts the words that title or content holds as whole words, and
// those of typos it holds with a letter wrong. SQLite runs it as words_held;
// PostgreSQL has the same rule as a regular expression.
func wordsHeld(title, content string, words, typos []string) int {
	n := 0
	for _, w := range words {
		if holdsWord(title, w) || holdsWord(content, w) || slices.Contains(typos, w) && (holdsTypo(title, w) || holdsTypo(content, w)) {
			n++
		}
	}
	return n
}

// misspelt is the words long enough to be found with a letter wrong that no
// document of pool holds: a word some page has is written right.
func misspelt(ctx context.Context, tx dbTx, pool string, words []string) ([]string, error) {
	var out []string
	for _, w := range words {
		if utf8.RuneCountInString(w) < typoRunes {
			continue
		}
		n, like := 0, "%"+likeEscaped(w)+"%"
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM (SELECT 1 FROM `+databaseSchema+`.documents
			WHERE pool_id = $1 AND (title_norm LIKE $2 ESCAPE '\' OR content_norm LIKE $2 ESCAPE '\') LIMIT 1) AS one`, pool, like).Scan(&n); err != nil {
			return nil, err
		}
		if n == 0 {
			out = append(out, w)
		}
	}
	return out, nil
}

// holdsTypo says text has a word that is word with a letter wrong, missing or
// too many.
func holdsTypo(text, word string) bool {
	size := utf8.RuneCountInString(word)
	if size < typoRunes {
		return false
	}
	want := wordGrams(nil, []rune(word))
	var run []rune
	var grams []uint64
	like := func() bool {
		if len(run) < size-2 || len(run) > size+2 {
			return false
		}
		grams = wordGrams(grams[:0], run)
		shared := 0
		for _, g := range grams {
			if slices.Contains(want, g) {
				shared++
			}
		}
		return float64(shared) >= typoSimilar*float64(len(want)+len(grams)-shared)
	}
	for _, r := range text {
		if !notWordRune(r) {
			run = append(run, r)
			continue
		}
		if like() {
			return true
		}
		run = run[:0]
	}
	return like()
}

// wordGrams adds the distinct trigrams of one word to grams, as trigramsOf.
func wordGrams(grams []uint64, word []rune) []uint64 {
	at := func(i int) rune {
		if i < 0 || i >= len(word) {
			return ' '
		}
		return word[i]
	}
	for i := -2; i < len(word)-1; i++ {
		if g := termKey([]rune{at(i), at(i + 1), at(i + 2)}); !slices.Contains(grams, g) {
			grams = append(grams, g)
		}
	}
	return grams
}

func holdsWord(text, word string) bool {
	if word == "" {
		return false
	}
	if first, _ := utf8.DecodeRuneInString(word); unspaced(first) {
		return strings.Contains(text, word)
	}
	for from := 0; ; {
		i := strings.Index(text[from:], word)
		if i < 0 {
			return false
		}
		start, end := from+i, from+i+len(word)
		before, _ := utf8.DecodeLastRuneInString(text[:start])
		after, _ := utf8.DecodeRuneInString(text[end:])
		if (start == 0 || notWordRune(before)) &&
			(end == len(text) || notWordRune(after) || utf8.RuneCountInString(word) >= prefixRunes) {
			return true
		}
		from = end
	}
}

// search answers the search action: one page of the documents of pool that hold
// the query or most of its words, the one that says it best first.
func (s *service) search(ctx context.Context, in queryInput) (any, error) {
	limit, _ := pageSize(in.Limit)
	terms := strings.TrimSpace(normalize(in.Query))
	words := searchWords(terms)
	var typos []string
	var found []storedDocument
	err := s.db.view(ctx, func(tx dbTx) error {
		rows, err := s.db.searchDocuments(ctx, tx, in.Pool, terms, wordCandidates)
		if err != nil {
			return err
		}
		if found, err = intactDocuments(rows); err != nil || len(words) == 0 {
			return err
		}
		if typos, err = misspelt(ctx, tx, in.Pool, words); err != nil {
			return err
		}
		if rows, err = s.db.searchDocumentWords(ctx, tx, in.Pool, words, typos, wordsNeeded(len(words)), wordCandidates); err != nil {
			return err
		}
		more, err := intactDocuments(rows)
		if err != nil {
			return err
		}
		had := map[string]bool{}
		for _, d := range found {
			had[d.ID] = true
		}
		for _, d := range more {
			// PostgreSQL finds a typo across two words too; this is the rule of both.
			if !had[d.ID] && wordsHeld(d.TitleNorm, d.ContentNorm, words, typos) >= wordsNeeded(len(words)) {
				found = append(found, d)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	found = rankDocuments(found, terms, words)
	from, next := min(in.Offset, len(found)), 0
	page := found[from:min(from+limit, len(found))]
	if from+limit < len(found) {
		next = from + limit
	}
	hits := []any{}
	for _, d := range page {
		hits = append(hits, map[string]any{"document": d.document, "snippet": snippet(d.Content, in.Query)})
	}
	return map[string]any{"hits": hits, "next_offset": next}, nil
}

// intactDocuments reads rows and leaves out a document whose content does not
// match its hash.
func intactDocuments(rows dbRows) ([]storedDocument, error) {
	defer rows.Close()
	var out []storedDocument
	for rows.Next() {
		d, err := scanDocument(rows)
		if err != nil {
			return nil, err
		}
		if validText(d.Content, maxContent) && hash(d.Content) == d.SHA256 {
			out = append(out, d)
		}
	}
	return out, rows.Err()
}

// The candidates come from the FTS5 trigram index: a quoted word matches it
// anywhere in the text, and a word with a typo shares some trigram with it. A
// pair of Han or kana is too short for that index, so the pool is read then.
func (b *sqliteBackend) searchDocumentWords(ctx context.Context, tx dbTx, pool string, words, typos []string, need, limit int) (dbRows, error) {
	args, among := []any{pool, need, limit, strings.Join(words, " "), strings.Join(typos, " ")}, ""
	if !slices.ContainsFunc(words, func(w string) bool { return utf8.RuneCountInString(w) < 3 }) {
		var match []string
		for _, w := range words {
			match = append(match, `"`+strings.ReplaceAll(w, `"`, `""`)+`"`)
			if slices.Contains(typos, w) {
				match = append(match, matchQuery(w))
			}
		}
		args, among = append(args, strings.Join(match, " OR ")), ` AND d.seq IN (SELECT rowid FROM documents_fts WHERE documents_fts MATCH $6)`
	}
	return tx.Query(ctx, `WITH scored AS MATERIALIZED (
			SELECT d.seq AS doc, words_held(d.title_norm, d.content_norm, $4, $5) AS held FROM documents d
			WHERE d.pool_id = $1`+among+`)
		SELECT `+qualified(documentColumns, "d")+` FROM scored JOIN documents d ON d.seq = scored.doc
		WHERE scored.held >= $2 ORDER BY scored.held DESC, length(d.content_norm), d.id LIMIT $3`, args...)
}

// The LIKEs and <% (a word with a typo), both on the trigram index, leave out a
// document that holds no word even in part before the slower whole-word test
// reads it.
func (b *pgBackend) searchDocumentWords(ctx context.Context, tx dbTx, pool string, words, typos []string, need, limit int) (dbRows, error) {
	args := []any{pool, need, limit}
	either, held := make([]string, len(words)), make([]string, len(words))
	for i, w := range words {
		start, end, nearly := `(^|[^[:alnum:]])`, `($|[^[:alnum:]])`, ""
		if utf8.RuneCountInString(w) >= prefixRunes {
			end = ""
		}
		if first, _ := utf8.DecodeRuneInString(w); unspaced(first) {
			start, end = "", ""
		}
		args = append(args, "%"+likeEscaped(w)+"%", start+w+end)
		like, word := len(args)-1, len(args)
		if slices.Contains(typos, w) {
			args = append(args, w)
			nearly = fmt.Sprintf(` OR $%d <%% title_norm OR $%[1]d <%% content_norm`, len(args))
		}
		either[i] = fmt.Sprintf(`title_norm LIKE $%d ESCAPE '\' OR content_norm LIKE $%[1]d ESCAPE '\'%s`, like, nearly)
		held[i] = fmt.Sprintf(`CASE WHEN (title_norm LIKE $%d ESCAPE '\' AND title_norm ~ $%d) OR (content_norm LIKE $%[1]d ESCAPE '\' AND content_norm ~ $%[2]d)%s THEN 1 ELSE 0 END`, like, word, nearly)
	}
	if _, err := tx.Exec(ctx, `SELECT set_config('pg_trgm.word_similarity_threshold', $1, true)`, fmt.Sprint(typoSimilar)); err != nil {
		return nil, err
	}
	return tx.Query(ctx, `WITH scored AS MATERIALIZED (
			SELECT id AS doc, `+strings.Join(held, " + ")+` AS held FROM `+databaseSchema+`.documents
			WHERE pool_id = $1 AND (`+strings.Join(either, " OR ")+`))
		SELECT `+qualified(documentColumns, "d")+` FROM scored JOIN `+databaseSchema+`.documents d ON d.pool_id = $1 AND d.id = scored.doc
		WHERE scored.held >= $2 ORDER BY scored.held DESC, length(d.content_norm), d.id LIMIT $3`, args...)
}
