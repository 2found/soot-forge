package datapool

import (
	"context"
	"strings"
	"testing"
)

// Text a caller typed under a page's address says so, to the caller at once and
// to whoever reads the document later; the page's own text, once fetched into
// the same document, takes the mark away even when the words are the same.
func TestTypedTextNeverPassesForThePage(t *testing.T) {
	s := testService(t, "manager", "manager")
	create(t, s, "kb")
	s.fetch = func(string) (string, error) { return "Open from eight to five.", nil }
	const page = "https://example.com/hours"
	typedIn := func(id string) bool {
		t.Helper()
		docs := invoke(t, s, "query", queryInput{Action: "list", Pool: "kb"}).(map[string]any)["documents"].([]document)
		for _, d := range docs {
			if d.ID == id {
				return d.Writer.Typed
			}
		}
		t.Fatal("no document", id)
		return false
	}
	write := func(in writeInput) receipt {
		t.Helper()
		in.Action, in.Pool, in.Title = "upsert", "kb", "Hours"
		return invoke(t, s, "write", in).(receipt)
	}

	r := write(writeInput{ID: "hours", RequestID: "w-1", Content: "Open from eight to five.", Source: page})
	if !r.Document.Writer.Typed || !strings.Contains(r.Note, "url and no content") || !typedIn("hours") {
		t.Fatalf("typed text passes for the page: %+v", r)
	}
	r = write(writeInput{ID: "hours", RequestID: "w-2", URL: page})
	if r.Document.Writer.Typed || r.Note != "" || r.Document.Revision != 2 || typedIn("hours") {
		t.Fatalf("the fetched page keeps the mark: %+v", r)
	}
	for id, source := range map[string]string{"own": "", "answered": "soot://librarian/answered"} {
		if r = write(writeInput{ID: id, RequestID: "w-" + id, Content: "A fact.", Source: source}); r.Document.Writer.Typed || r.Note != "" {
			t.Fatalf("a document that names no page is marked: %+v", r)
		}
	}

	_, err := s.write(context.Background(), writeInput{Action: "upsert", Pool: "kb", ID: "hours", RequestID: "w-3", Title: "Hours", Content: "Open all day.", URL: page})
	if err == nil || !strings.Contains(err.Error(), "not both") {
		t.Fatal("typed text accepted under an import url", err)
	}
}
