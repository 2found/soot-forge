package datapool

import (
	"os"
	"strings"
	"testing"
)

func page(t *testing.T, name string) string {
	t.Helper()
	raw, err := os.ReadFile("testdata/" + name)
	if err != nil {
		t.Fatal(err)
	}
	text, err := htmlText(string(raw))
	if err != nil {
		t.Fatal(err)
	}
	return text
}

// section is the lines of text from heading to the next heading.
func section(t *testing.T, text, heading string) string {
	t.Helper()
	_, rest, ok := strings.Cut("\n"+text, "\n"+heading+"\n")
	if !ok {
		t.Fatalf("no heading %q in %s", heading, text)
	}
	before, _, _ := strings.Cut(rest, "\n#")
	return before
}

// A real price page: what one plan does not have yet, and the label over its
// card, stay under that plan's heading, and a row of the comparison says which
// plan each value is of.
func TestAPricePageKeepsWhichPlanASentenceIsAbout(t *testing.T) {
	text := page(t, "pricing_page.html")
	with := section(t, text, "### Chạy cùng chúng tôi")
	if !strings.Contains(with, "Truy cập sớm") || !strings.Contains(with, "Chưa có đăng ký tự phục vụ, bảng giá hay SLA.") {
		t.Fatalf("section = %q", with)
	}
	if own := section(t, text, "### Chạy trên máy chủ của bạn"); strings.Contains(own, "SLA") || strings.Contains(own, "Truy cập sớm") {
		t.Fatalf("another plan's words are in the section: %q", own)
	}
	if !strings.Contains(text, "\nBạn trả | Tự chạy: Nhà cung cấp AI + máy của bạn | Máy chủ của bạn: Nhà cung cấp AI + máy chủ của bạn | Cùng chúng tôi: ") {
		t.Fatalf("the table lost its columns: %s", text)
	}
}

func TestADocsPageKeepsItsShape(t *testing.T) {
	text := page(t, "docs_page.html")
	if !strings.HasPrefix(text, "# Sản phẩm, đội, việc\n") || strings.Contains(text, "Menu") || strings.Contains(text, "Chân trang") {
		t.Fatalf("page = %.200q", text)
	}
	if model := section(t, text, "## Mô hình"); !strings.Contains(model, "```\nCỐ ĐỊNH (config trong deployment.json") || !strings.Contains(model, "\n  Workspace ─ Sản phẩm") {
		t.Fatalf("the code block lost its lines: %q", model)
	}
	if uses := section(t, text, "### Dùng cái nào cho việc nào"); !strings.Contains(uses, "\nBạn cần: Ai làm | Dùng: Một địa chỉ") {
		t.Fatalf("table = %q", uses)
	}
}

func TestPageTextOfPlainAndBrokenHTML(t *testing.T) {
	for name, c := range map[string]struct{ html, want string }{
		"no heading":    {`<div>Open <b>every</b> day.<br>Closed at Tet.</div>`, "Open every day.\n\nClosed at Tet."},
		"no markup":     {"Just\n  words", "Just words"},
		"list":          {`<p>Bring:</p><ul><li>Paper<li><p>Pen</p><ul><li>blue</ul></ul>`, "Bring:\n- Paper\n- Pen\n- blue"},
		"never closed":  {`<h2>Price<p>Ten <i>a month</h2><table><tr><td>A<td>1<tr><td>B<td>2`, "## Price Ten a month\n\nA | 1\nB | 2"},
		"layout table":  {`<table><tr><td><h2>Hours</h2><p>9 to 5</td><td><h2>Place</h2>Hanoi</td></tr></table>`, "## Hours\n\n9 to 5\n\n## Place\n\nHanoi"},
		"label on top":  {`<section><span>New</span><h3>Pro</h3><p>Ten.</p></section>`, "### Pro\n\nNew\n\nTen."},
		"empty heading": {`<h2><svg></svg></h2><p>Text.</p>`, "Text."},
		"linked card":   {`<a href="/x"><h3>Card</h3><p>Body.</p></a>`, "### Card\n\nBody."},
	} {
		if got, err := htmlText(c.html); err != nil || got != c.want {
			t.Errorf("%s: %q, %v; want %q", name, got, err, c.want)
		}
	}
}

// Column names repeated in every row may take a page past the size limit it
// was under: it is stored as its words then, not refused.
func TestAPageItsShapeMakesTooLongKeepsItsWords(t *testing.T) {
	row := "<tr><td>" + strings.Repeat("a", 20) + "</td><td>b</td></tr>"
	raw := "<table><tr><th>" + strings.Repeat("Left ", 20) + "</th><th>Right</th></tr>" + strings.Repeat(row, 2000) + "</table>"
	text, err := htmlText(raw)
	if err != nil || len(text) > maxContent || strings.Count(text, "\n") != 0 || strings.Count(text, " b") != 2000 {
		t.Fatalf("%d bytes, %d lines, %v", len(text), strings.Count(text, "\n"), err)
	}
}

// The marks and line breaks are for the reader: a phrase is found across them,
// with accents and without, in a page and in Markdown a person pasted.
func TestSearchReadsPastTheMarksOfAPagesShape(t *testing.T) {
	s := testService(t, "manager", "manager")
	create(t, s, "kb")
	raw, err := os.ReadFile("testdata/pricing_page.html")
	if err != nil {
		t.Fatal(err)
	}
	s.fetch = func(string) (string, error) { return htmlText(string(raw)) }
	invoke(t, s, "write", writeInput{Action: "upsert", Pool: "kb", ID: "pricing", RequestID: "w-1", Title: "Bảng giá", URL: "https://example.com/pricing"})
	writeDoc(t, s, "kb", "pasted", "w-2", "# Đổi hàng\n\n- Trong bảy ngày\n- Giữ hóa đơn\n")
	for q, want := range map[string]string{
		"Chạy cùng chúng tôi Truy cập sớm":   "pricing",
		"chay cung chung toi truy cap som":   "pricing",
		"doi hang trong bay ngay giu":        "pasted",
		"Trong bảy ngày Giữ hóa đơn":         "pasted",
		"đăng ký tự phục vụ bảng giá và SLA": "pricing",
	} {
		hits := invoke(t, s, "query", queryInput{Action: "search", Pool: "kb", Query: q}).(map[string]any)["hits"].([]any)
		if len(hits) == 0 || hits[0].(map[string]any)["document"].(document).ID != want {
			t.Errorf("%q: hits = %v, want %s", q, hits, want)
			continue
		}
		if snip := hits[0].(map[string]any)["snippet"].(string); strings.Contains(q, "SLA") && !strings.Contains(snip, "### Chạy cùng chúng tôi") {
			t.Errorf("the snippet does not say which plan it is about: %q", snip)
		}
	}
}

// A page imported before it kept its shape changes when it is imported again
// under its id: the same document at a new revision, never a second one.
func TestImportingAPageAgainReplacesIt(t *testing.T) {
	s := testService(t, "manager", "manager")
	create(t, s, "kb")
	raw := `<h2>Pro</h2><p>Ten a month.</p>`
	flat := true
	s.fetch = func(string) (string, error) {
		text, err := htmlText(raw)
		if flat {
			text = plainText(text)
		}
		return text, err
	}
	in := writeInput{Action: "upsert", Pool: "kb", ID: "pricing", RequestID: "w-1", Title: "Pricing", URL: "https://example.com/pricing"}
	first := invoke(t, s, "write", in).(receipt)
	flat, in.RequestID = false, "w-2"
	again := invoke(t, s, "write", in).(receipt)
	if again.Document.Revision != first.Document.Revision+1 {
		t.Fatalf("revision %d after %d", again.Document.Revision, first.Document.Revision)
	}
	hits := invoke(t, s, "query", queryInput{Action: "search", Pool: "kb", Query: "Ten a month"}).(map[string]any)["hits"].([]any)
	if len(hits) != 1 || hits[0].(map[string]any)["snippet"] != "## Pro\n\nTen a month." {
		t.Fatalf("hits = %v", hits)
	}
}
