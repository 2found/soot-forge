package datapool

import (
	"fmt"
	"slices"
	"strings"
	"testing"
)

// A page a customer asks about is long and never holds the question as asked:
// the words that matter are spread over it.
func TestSearchFindsAPageByTheWordsOfAQuestion(t *testing.T) {
	s := testService(t, "manager", "manager")
	create(t, s, "kb")
	filler := strings.Repeat("Một đoạn giới thiệu chung không nói gì cụ thể về điều khách cần biết.\n", 40)
	for id, body := range map[string]string{
		"pricing": filler + "Bạn trả tiền cho nhà cung cấp AI.\nKhông có gói nào phải mua mỗi tháng.\n" + filler,
		"server":  filler + "Cài trên máy chủ riêng của bạn, một máy phục vụ nhiều dự án.\n" + filler,
		"returns": filler + "Đổi hàng trong bảy ngày, giữ hóa đơn.\n" + filler,
	} {
		invoke(t, s, "write", writeInput{Action: "upsert", Pool: "kb", ID: id, RequestID: "w-" + id, Title: "Trang " + id, Content: body})
	}
	search := func(q string, offset int) ([]string, []string) {
		var ids, snippets []string
		for _, h := range invoke(t, s, "query", queryInput{Action: "search", Pool: "kb", Query: q, Offset: offset}).(map[string]any)["hits"].([]any) {
			ids = append(ids, h.(map[string]any)["document"].(document).ID)
			snippets = append(snippets, h.(map[string]any)["snippet"].(string))
		}
		return ids, snippets
	}
	for q, want := range map[string]string{
		"mỗi tháng phải mua gói bao nhiêu tiền": "pricing",
		"moi thang phai mua goi bao nhieu tien": "pricing",
		"chạy trên máy chủ riêng được không":    "server",
		"hóa đơn đổi hàng mấy ngày":             "returns",
	} {
		ids, snippets := search(q, 0)
		if len(ids) == 0 || ids[0] != want {
			t.Errorf("%q: got %v, want first %s", q, ids, want)
			continue
		}
		if strings.HasPrefix(snippets[0], "Một đoạn") {
			t.Errorf("%q: the snippet is the page's opening, not the part about it", q)
		}
	}
	// One word of several is no answer, and a later page never starts over.
	if ids, _ := search("tuyển kế toán trưởng ngày", 0); len(ids) != 0 {
		t.Error("one shared word matched", ids)
	}
	if ids, _ := search("chạy trên máy chủ riêng được không", 20); len(ids) != 0 {
		t.Error("an offset past the end repeated the word matches", ids)
	}
	// What the first search finds is still all of the answer.
	if ids, _ := search("máy chủ riêng", 0); !slices.Equal(ids, []string{"server"}) {
		t.Error("an exact run of text brought word matches along", ids)
	}
}

// More pages than are ranked hold the letters of the words, "gia" in "giao":
// the page that says fewer words, but says them, must be among the ones ranked.
func TestSearchKeepsTheShortPageAmongManyLongOnes(t *testing.T) {
	s := testService(t, "manager", "manager")
	create(t, s, "kb")
	pad := strings.Repeat("Chuyện khác hẳn, đọc cho vui.\n", 20)
	long := pad + "giao " + pad + "xthang " + pad + "goiy " + pad + "muaban " + pad + "moila " + pad
	for i := range wordCandidates + 5 {
		id := fmt.Sprintf("a-%03d", i)
		invoke(t, s, "write", writeInput{Action: "upsert", Pool: "kb", ID: id, RequestID: "w-" + id, Title: "Long", Content: long + id})
	}
	invoke(t, s, "write", writeInput{Action: "upsert", Pool: "kb", ID: "z-pricing", RequestID: "w-z", Title: "Short", Content: strings.Repeat("Một đoạn giới thiệu chung, không có gì cụ thể.\n", 40) + "Trả giá nào cũng được. Có nhiều gói. Tính theo tháng."})
	hits := invoke(t, s, "query", queryInput{Action: "search", Pool: "kb", Query: "gia mua goi moi thang"}).(map[string]any)["hits"].([]any)
	if len(hits) != 1 || hits[0].(map[string]any)["document"].(document).ID != "z-pricing" {
		t.Fatal(hits)
	}
}

// A long page holds every common word somewhere; the page that says them
// together is the one about the question.
func TestRankPutsThePassageBeforeTheLongPage(t *testing.T) {
	gap := strings.Repeat("filler ", passageWords)
	doc := func(id, text string) storedDocument {
		return storedDocument{document: document{ID: id}, ContentNorm: text}
	}
	docs := []storedDocument{
		doc("a-manual", "moi lan "+gap+"cuoi thang "+gap+"co phai "+gap+"di mua "+gap+"mot goi "+gap+"bao nhieu "+gap+"doi tien"),
		doc("b-pricing", gap+"khong phai mua goi nao moi thang "+gap),
		doc("c-other", gap+"moi thang "+gap),
	}
	words := searchWords("moi thang co phai mua goi bao nhieu tien")
	var ids []string
	for _, d := range rankByWords(docs, words, 8) {
		ids = append(ids, d.ID)
	}
	if !slices.Equal(ids, []string{"b-pricing", "a-manual"}) {
		t.Fatal(ids)
	}
	if got := rankByWords(docs, words, 1); len(got) != 1 {
		t.Fatal("limit", len(got))
	}
}

func TestAWordCountsWholeOrAsTheStartOfALongerOne(t *testing.T) {
	for _, c := range []struct {
		text, word string
		want       bool
	}{
		{"giao hang", "gia", false}, {"bao gia", "gia", true}, {"gia: 10", "gia", true}, {"giao gia", "gia", true},
		{"thang10", "thang", true}, {"xthang", "thang", false}, {"", "gia", false}, {"gia", "gia", true},
	} {
		if got := holdsWord(c.text, c.word); got != c.want {
			t.Errorf("%q holds %q: %v", c.text, c.word, got)
		}
	}
}

func TestSearchWordsAreBoundedAndNeedMoreThanOne(t *testing.T) {
	if got := searchWords("gia"); got != nil {
		t.Fatal(got)
	}
	if got := searchWords("ai co gia gia thang"); !slices.Equal(got, []string{"gia", "thang"}) {
		t.Fatal(got)
	}
	var long []string
	for r := 'a'; r <= 'z'; r++ {
		long = append(long, strings.Repeat(string(r), 4))
	}
	if got := searchWords(strings.Join(long, " ")); len(got) != maxSearchWords {
		t.Fatal(len(got))
	}
	// The known limit: text without spaces has no words to look up.
	if got := searchWords("月額料金はいくらですか"); got != nil {
		t.Fatal(got)
	}
	if wordsNeeded(2) != 2 || wordsNeeded(3) != 2 || wordsNeeded(8) != 4 {
		t.Fatal("half of the words, never one")
	}
}
