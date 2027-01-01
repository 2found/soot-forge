package datapool

import (
	"cmp"
	"math"
	"slices"
	"strings"
	"unicode"
)

// The documents a search brings are ordered the way Soot orders its memories
// (2ai core/textmatch, the same BM25): a term counts by how few passages have
// it, so in a long question the words that name its subject decide. Words and
// grams are scored apart and count equally: whole words say what the text is
// about, grams still find it through a typo or another ending.

const (
	// passageRunes is the length of one passage. A document counts by its best
	// one: a long page holds every common word somewhere, which says nothing.
	passageRunes = 700
	// maxPassages bounds what one search scores.
	maxPassages = 4000
	// BM25's two knobs: how fast repeating a term stops counting, and how much
	// the length of a text is held against it.
	saturation = 1.2
	lengthPull = 0.5
)

// rankDocuments puts the document whose best passage says most of terms first;
// one with exactly that title comes before all. terms and the documents' norm
// fields are normalized alike.
func rankDocuments(docs []storedDocument, terms string, words []string) []storedDocument {
	var texts []string
	var of []int
	for i, d := range docs {
		for n, p := range passages(d.ContentNorm) {
			if n == 0 || len(texts) < maxPassages && slices.ContainsFunc(words, func(w string) bool { return strings.Contains(p, w) }) {
				texts, of = append(texts, d.TitleNorm+"\n"+p), append(of, i)
			}
		}
	}
	best := make([]float64, len(docs))
	for i, s := range textRank(terms, texts) {
		best[of[i]] = max(best[of[i]], s)
	}
	for i, d := range docs {
		if d.TitleNorm == terms {
			best[i] = 2 // textRank's best is 1
		}
	}
	order := make([]int, len(docs))
	for i := range order {
		order[i] = i
	}
	slices.SortFunc(order, func(a, b int) int {
		return cmp.Or(cmp.Compare(best[b], best[a]), strings.Compare(docs[a].ID, docs[b].ID))
	})
	out := make([]storedDocument, len(docs))
	for i, at := range order {
		out[i] = docs[at]
	}
	return out
}

// passages cuts text into pieces of about passageRunes, at a space or a line
// break where there is one near the end. Text always has a first passage.
func passages(text string) []string {
	r := []rune(text)
	var out []string
	for len(r) > passageRunes {
		end := passageRunes
		for i := end; i > passageRunes*3/4; i-- {
			if unicode.IsSpace(r[i]) {
				end = i
				break
			}
		}
		out, r = append(out, string(r[:end])), r[end:]
	}
	return append(out, string(r))
}

// textRank scores each of texts against query, 0 (nothing in common) to 1 (the
// best of them).
func textRank(query string, texts []string) []float64 {
	words, grams := newTerms(), newTerms()
	eachTerm(query, words.want, grams.want)
	for _, t := range texts {
		words.next()
		grams.next()
		eachTerm(t, words.see, grams.see)
		words.done()
		grams.done()
	}
	out := words.scores()
	for i, s := range grams.scores() {
		out[i] += s
	}
	return toBest(out)
}

// eachTerm calls word with every word of s and gram with every gram: trigrams
// of a word padded with spaces, so short words and word starts match. A run of
// Han or kana has no word breaks: its pairs are both.
func eachTerm(s string, word, gram func(uint64)) {
	text, padded := []rune(s), make([]rune, 0, 32)
	for start := 0; start < len(text); {
		if notWordRune(text[start]) {
			start++
			continue
		}
		end, runs := start+1, unspaced(text[start])
		for end < len(text) && !notWordRune(text[end]) && unspaced(text[end]) == runs {
			end++
		}
		term := text[start:end]
		start = end
		if runs {
			n := min(2, len(term))
			for i := 0; i+n <= len(term); i++ {
				k := termKey(term[i : i+n])
				word(k)
				gram(k)
			}
			continue
		}
		padded = append(append(append(padded[:0], ' ', ' '), term...), ' ')
		word(termKey(padded))
		for i := 0; i+3 <= len(padded); i++ {
			gram(termKey(padded[i : i+3]))
		}
	}
}

// unspaced says r is of a script written without spaces between words.
func unspaced(r rune) bool {
	return r >= 0x3000 && (unicode.In(r, unicode.Han, unicode.Hiragana, unicode.Katakana) || r == 'ー' || r == '々')
}

// termCounts counts, over the texts, the terms a query has.
type termCounts struct {
	ids   map[uint64]int
	in    []int // how many texts have each term
	here  []int // how often the text being read has it
	sizes []int
	hits  []termHit
}

type termHit struct{ text, term, count int }

func newTerms() *termCounts { return &termCounts{ids: map[uint64]int{}} }

func (t *termCounts) want(key uint64) {
	if _, ok := t.ids[key]; !ok {
		t.ids[key] = len(t.ids)
		t.in, t.here = append(t.in, 0), append(t.here, 0)
	}
}

func (t *termCounts) next() { t.sizes = append(t.sizes, 0) }

func (t *termCounts) see(key uint64) {
	t.sizes[len(t.sizes)-1]++
	if id, ok := t.ids[key]; ok {
		t.here[id]++
	}
}

func (t *termCounts) done() {
	for id, n := range t.here {
		if n > 0 {
			t.in[id]++
			t.hits = append(t.hits, termHit{len(t.sizes) - 1, id, n})
			t.here[id] = 0
		}
	}
}

func (t *termCounts) scores() []float64 {
	out, n, total := make([]float64, len(t.sizes)), float64(len(t.sizes)), 0
	for _, size := range t.sizes {
		total += size
	}
	for _, h := range t.hits {
		in, count := float64(t.in[h.term]), float64(h.count)
		long := float64(t.sizes[h.text]) * n / float64(max(1, total))
		out[h.text] += math.Log(1+(n-in+0.5)/(in+0.5)) * count * (saturation + 1) / (count + saturation*(1-lengthPull+lengthPull*long))
	}
	return toBest(out)
}

func toBest(scores []float64) []float64 {
	best := 0.0
	for _, s := range scores {
		best = max(best, s)
	}
	if best > 0 {
		for i := range scores {
			scores[i] /= best
		}
	}
	return scores
}

// termKey is a term's 64-bit FNV-1a hash: the counts need no strings kept.
func termKey(term []rune) uint64 {
	h := uint64(14695981039346656037)
	for _, r := range term {
		h = (h ^ uint64(r)) * 1099511628211
	}
	return h
}
