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
	// A page that shares one common word with an exact run of text stays out.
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
	gap := strings.Repeat("filler ", passageRunes/6)
	doc := func(id, title, text string) storedDocument {
		return storedDocument{document: document{ID: id}, TitleNorm: title, ContentNorm: text}
	}
	docs := []storedDocument{
		doc("a-manual", "huong dan", "moi lan "+gap+"cuoi thang "+gap+"co phai "+gap+"di mua "+gap+"mot goi "+gap+"bao nhieu "+gap+"doi tien"),
		doc("b-pricing", "gia", gap+"khong phai mua goi nao moi thang "+gap),
		doc("c-empty", "trong", ""),
	}
	order := func(q string) (ids []string) {
		for _, d := range rankDocuments(docs, q, searchWords(q)) {
			ids = append(ids, d.ID)
		}
		return ids
	}
	if got := order("moi thang co phai mua goi bao nhieu tien"); !slices.Equal(got, []string{"b-pricing", "a-manual", "c-empty"}) {
		t.Fatal(got)
	}
	if got := order("trong"); got[0] != "c-empty" {
		t.Fatal("the title asked for comes first", got)
	}
}

// A title that is a little like the question must not hide the page that answers
// it, a typo still finds it, and so does Japanese, which has no spaces.
func TestSearchRanksAllItFoundTogether(t *testing.T) {
	s := testService(t, "manager", "manager")
	create(t, s, "kb")
	for id, d := range map[string][2]string{
		"a-wallet": {"Hoàn tiền vào ví", "Ví giữ tiền của bạn."},
		"z-refund": {"Chính sách", "Mua nhầm gói thì được hoàn tiền trong bảy ngày, gửi yêu cầu cho nhóm hỗ trợ."},
		"offline":  {"Nghe ngoại tuyến", "Chọn download trên trang truyện để nghe khi không có mạng."},
		"ja-plan":  {"料金プラン", "月額料金は980円です。解約はいつでもできます。"},
		"ja-other": {"会社概要", "東京にある会社です。お問い合わせはメールでお願いします。"},
	} {
		invoke(t, s, "write", writeInput{Action: "upsert", Pool: "kb", ID: id, RequestID: "w-" + id, Title: d[0], Content: d[1]})
	}
	for q, want := range map[string]string{
		"mua nhầm gói hoàn tiền": "z-refund",
		"dowload truyện":         "offline",
		"dowload":                "offline",
		"月額料金はいくらですか":            "ja-plan",
	} {
		hits := invoke(t, s, "query", queryInput{Action: "search", Pool: "kb", Query: q}).(map[string]any)["hits"].([]any)
		if len(hits) == 0 || hits[0].(map[string]any)["document"].(document).ID != want {
			t.Errorf("%q: %v, want first %s", q, hits, want)
		}
	}
	page := func(offset int) (string, int) {
		out := invoke(t, s, "query", queryInput{Action: "search", Pool: "kb", Query: "hoàn tiền", Limit: 1, Offset: offset}).(map[string]any)
		return out["hits"].([]any)[0].(map[string]any)["document"].(document).ID, out["next_offset"].(int)
	}
	first, next := page(0)
	second, end := page(next)
	if next != 1 || end != 0 || first == second {
		t.Fatal("pages", first, next, second, end)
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

func TestSearchWordsAreBounded(t *testing.T) {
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
	if got := searchWords("月額料金はいくらですか"); !slices.Equal(got, []string{"月額", "額料", "料金", "金は"}) {
		t.Fatal(got)
	}
	if wordsNeeded(0) != 0 || wordsNeeded(1) != 1 || wordsNeeded(2) != 2 || wordsNeeded(3) != 2 || wordsNeeded(8) != 4 {
		t.Fatal("half of the words, of several never one")
	}
}
