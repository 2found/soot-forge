package datapool

import (
	"cmp"
	"context"
	"fmt"
	"math"
	"slices"
	"strings"
	"unicode/utf8"
)

// The first search finds a document that holds the query as one run of text, or
// is similar to it as a whole. Neither is true of a long page and a question
// about it: "how much does a plan cost each month" is on no price page in those
// words. So a search that found nothing looks for the query's words one by one
// and keeps the documents that hold most of them.
//
// Words are what spaces and punctuation part. A question in Japanese or Chinese
// is one run without spaces, so it gets no second search: there only a keyword
// the page holds as written is found (searchDocuments).

const (
	// maxSearchWords bounds the words one search looks up; the first ones win.
	maxSearchWords = 16
	// wordCandidates is how many documents the database hands over to be ranked,
	// the short ones first among equals: a long one holds more words by chance.
	wordCandidates = 100
)

// searchWords is the distinct words of a normalized query that a trigram index
// can look up. Fewer than two is no more than the first search already tried.
func searchWords(terms string) []string {
	var out []string
	for _, w := range strings.FieldsFunc(terms, notWordRune) {
		if utf8.RuneCountInString(w) >= 3 && !slices.Contains(out, w) && len(out) < maxSearchWords {
			out = append(out, w)
		}
	}
	if len(out) < 2 {
		return nil
	}
	return out
}

// wordsNeeded is how many of n query words a document must hold: half of them,
// and never just one, which says nothing about what was asked.
func wordsNeeded(n int) int { return max(2, (n+1)/2) }

// prefixRunes is how long a query word must be for a longer word that starts
// with it to count as it (matchTerm): "chapter" for "chapters", never "gia" for
// "giao".
const prefixRunes = 4

// wordsHeld counts the words that title or content holds as whole words. SQLite
// runs it as words_held; PostgreSQL has the same rule as a regular expression.
func wordsHeld(title, content string, words []string) int {
	n := 0
	for _, w := range words {
		if holdsWord(title, w) || holdsWord(content, w) {
			n++
		}
	}
	return n
}

func holdsWord(text, word string) bool {
	if word == "" {
		return false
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

// search answers the search action: the documents of pool that hold the query,
// else, on the first page only, the ones that hold most of its words.
func (s *service) search(ctx context.Context, in queryInput) (any, error) {
	limit, _ := pageSize(in.Limit)
	terms := strings.TrimSpace(normalize(in.Query))
	hits := []any{}
	next := 0
	err := s.db.view(ctx, func(tx dbTx) error {
		rows, err := s.db.searchDocuments(ctx, tx, in.Pool, terms, limit, in.Offset)
		if err != nil {
			return err
		}
		found, err := intactDocuments(rows)
		if err != nil {
			return err
		}
		if len(found) == limit && in.Offset+limit <= 980 {
			next = in.Offset + limit
		}
		if words := searchWords(terms); len(found) == 0 && in.Offset == 0 && words != nil {
			if rows, err = s.db.searchDocumentWords(ctx, tx, in.Pool, words, wordsNeeded(len(words)), wordCandidates); err != nil {
				return err
			}
			if found, err = intactDocuments(rows); err != nil {
				return err
			}
			found = rankByWords(found, words, limit)
		}
		for _, d := range found {
			hits = append(hits, map[string]any{"document": d.document, "snippet": snippet(d.Content, in.Query)})
		}
		return nil
	})
	if err != nil {
		return nil, err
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

// passageWords is how many words of a document count as one passage.
const passageWords = 120

// rankByWords orders the documents that hold enough of words. First comes the one
// whose best passage says the most of them together, a word that is rare in
// these documents counting for more: a long document holds every common word
// somewhere, and that says nothing about what was asked.
func rankByWords(docs []storedDocument, words []string, limit int) []storedDocument {
	terms := map[string]bool{}
	for _, w := range words {
		terms[w] = true
	}
	type scored struct {
		doc   storedDocument
		hits  []wordAt
		score float64
	}
	var kept []scored
	count := map[string]int{}
	for _, d := range docs {
		hits, distinct := wordsIn(d.TitleNorm+"\n"+d.ContentNorm, terms)
		if distinct < wordsNeeded(len(words)) {
			continue
		}
		kept = append(kept, scored{doc: d, hits: hits})
		for _, h := range hits {
			count[h.term]++
		}
	}
	for i := range kept {
		kept[i].score = bestPassage(kept[i].hits, words, count)
	}
	slices.SortFunc(kept, func(a, b scored) int {
		return cmp.Or(cmp.Compare(b.score, a.score), strings.Compare(a.doc.ID, b.doc.ID))
	})
	out := []storedDocument{}
	for _, k := range kept[:min(len(kept), limit)] {
		out = append(out, k.doc)
	}
	return out
}

// wordAt is one query word found at a word position of a document.
type wordAt struct {
	at   int
	term string
}

func wordsIn(text string, terms map[string]bool) (hits []wordAt, distinct int) {
	seen := map[string]bool{}
	for i, w := range strings.FieldsFunc(text, notWordRune) {
		if t := matchTerm(w, terms); t != "" {
			hits = append(hits, wordAt{i, t})
			seen[t] = true
		}
	}
	return hits, len(seen)
}

// bestPassage is the weight of the distinct words in the best passage of hits.
// Both edges of the passage only move forward.
func bestPassage(hits []wordAt, words []string, count map[string]int) float64 {
	weight := func(term string) float64 { return 1 / (1 + math.Log(float64(count[term]))) }
	best, left := 0.0, 0
	inside := map[string]int{}
	for _, h := range hits {
		inside[h.term]++
		for ; hits[left].at <= h.at-passageWords; left++ {
			inside[hits[left].term]--
		}
		score := 0.0
		for _, w := range words {
			if inside[w] > 0 {
				score += weight(w)
			}
		}
		best = max(best, score)
	}
	return best
}

// The candidates come from the FTS5 trigram index: a quoted word matches it
// anywhere in the text, so no document outside them can hold one.
func (b *sqliteBackend) searchDocumentWords(ctx context.Context, tx dbTx, pool string, words []string, need, limit int) (dbRows, error) {
	quoted := make([]string, len(words))
	for i, w := range words {
		quoted[i] = `"` + strings.ReplaceAll(w, `"`, `""`) + `"`
	}
	return tx.Query(ctx, `WITH scored AS MATERIALIZED (
			SELECT d.seq AS doc, words_held(d.title_norm, d.content_norm, $4) AS held FROM documents d
			WHERE d.pool_id = $1 AND d.seq IN (SELECT rowid FROM documents_fts WHERE documents_fts MATCH $5))
		SELECT `+qualified(documentColumns, "d")+` FROM scored JOIN documents d ON d.seq = scored.doc
		WHERE scored.held >= $2 ORDER BY scored.held DESC, length(d.content_norm), d.id LIMIT $3`,
		pool, need, limit, strings.Join(words, " "), strings.Join(quoted, " OR "))
}

// The LIKEs leave out a document that holds no word even in part before the
// slower whole-word test reads it.
func (b *pgBackend) searchDocumentWords(ctx context.Context, tx dbTx, pool string, words []string, need, limit int) (dbRows, error) {
	args := []any{pool, need, limit}
	either, held := make([]string, len(words)), make([]string, len(words))
	for i, w := range words {
		end := `($|[^[:alnum:]])`
		if utf8.RuneCountInString(w) >= prefixRunes {
			end = ""
		}
		args = append(args, "%"+likeEscaped(w)+"%", `(^|[^[:alnum:]])`+w+end)
		like, word := len(args)-1, len(args)
		either[i] = fmt.Sprintf(`title_norm LIKE $%d ESCAPE '\' OR content_norm LIKE $%d ESCAPE '\'`, like, like)
		held[i] = fmt.Sprintf(`CASE WHEN (title_norm LIKE $%d ESCAPE '\' AND title_norm ~ $%d) OR (content_norm LIKE $%d ESCAPE '\' AND content_norm ~ $%d) THEN 1 ELSE 0 END`, like, word, like, word)
	}
	return tx.Query(ctx, `WITH scored AS MATERIALIZED (
			SELECT id AS doc, `+strings.Join(held, " + ")+` AS held FROM `+databaseSchema+`.documents
			WHERE pool_id = $1 AND (`+strings.Join(either, " OR ")+`))
		SELECT `+qualified(documentColumns, "d")+` FROM scored JOIN `+databaseSchema+`.documents d ON d.pool_id = $1 AND d.id = scored.doc
		WHERE scored.held >= $2 ORDER BY scored.held DESC, length(d.content_norm), d.id LIMIT $3`, args...)
}
