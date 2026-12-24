package datapool

import (
	"errors"
	"strings"

	"golang.org/x/net/html"
)

// htmlText is the text of a page as light Markdown: a line for each heading,
// paragraph, list item and table row. What a sentence applies to is in the
// page's shape as much as in its words ("no public price yet" is one plan's,
// under that plan's heading); a page stored as one run of words lost that, and
// an answer drawn from it said it of every plan. A page whose shape takes it
// past maxContent is stored as its words alone.
func htmlText(data string) (string, error) {
	root, err := html.Parse(strings.NewReader(data))
	if err != nil {
		return "", errors.New("invalid source HTML")
	}
	text := joinBlocks(blocksOf(root))
	if !validText(text, maxContent) {
		text = wordsOf(root)
	}
	if text == "" || !validText(text, maxContent) {
		return "", errors.New("source has no usable text or is too large")
	}
	return text, nil
}

// block is one paragraph of a page; level is a heading's (0 for none), tight
// one that follows the block before it without an empty line.
type block struct {
	text  string
	level int
	tight bool
}

func joinBlocks(blocks []block) string {
	var b strings.Builder
	for i, p := range blocks {
		if i > 0 {
			b.WriteByte('\n')
			if !p.tight {
				b.WriteByte('\n')
			}
		}
		b.WriteString(p.text)
	}
	return b.String()
}

// skipped is an element whose text is no part of the page's content.
func skipped(n *html.Node) bool {
	if n.Type != html.ElementNode {
		return false
	}
	switch n.Data {
	case "script", "style", "head", "nav", "footer", "form", "noscript", "svg", "template":
		return true
	}
	return hiddenElement(n)
}

// blocksOf is the blocks under n, in reading order. Text and inline elements
// between two blocks make a paragraph of their own.
func blocksOf(n *html.Node) []block {
	var out []block
	var inline strings.Builder
	flush := func() {
		if text := strings.Join(strings.Fields(inline.String()), " "); text != "" {
			out = append(out, block{text: text})
		}
		inline.Reset()
	}
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		switch {
		case skipped(c):
		case c.Type == html.TextNode:
			inline.WriteString(c.Data + " ")
		case c.Type != html.ElementNode && c.Type != html.DocumentNode:
		case !holdsBlock(c):
			inline.WriteString(wordsOf(c) + " ")
		default:
			flush()
			out = append(out, element(c)...)
		}
	}
	flush()
	return out
}

func element(n *html.Node) []block {
	switch n.Data {
	case "h1", "h2", "h3", "h4", "h5", "h6":
		return heading(n, int(n.Data[1]-'0'))
	case "summary": // what a disclosure's text answers
		return heading(n, 6)
	case "pre":
		if text := strings.Trim(rawText(n), "\n"); strings.TrimSpace(text) != "" {
			return []block{{text: "```\n" + text + "\n```"}}
		}
		return nil
	case "table":
		if layoutTable(n) {
			break // a page laid out with a table: its cells are its blocks
		}
		return tableBlocks(n)
	case "li":
		return listItem(headingFirst(blocksOf(n)))
	case "article", "section":
		return headingFirst(blocksOf(n))
	}
	return blocksOf(n)
}

func heading(n *html.Node, level int) []block {
	text := wordsOf(n)
	if text == "" {
		return nil
	}
	return []block{{text: strings.Repeat("#", level) + " " + text, level: level}}
}

// eyebrowBytes bounds the text that may stand above a card's heading and
// belong to it: a label ("Early access"), not a paragraph.
const eyebrowBytes = 80

// headingFirst moves a card's heading above the label that stands over it on
// the page: read line by line, the label would close the card before.
func headingFirst(blocks []block) []block {
	size := 0
	for i, b := range blocks {
		if b.level > 0 {
			if i > 0 {
				out := append([]block{b}, blocks[:i]...)
				return append(out, blocks[i+1:]...)
			}
			break
		}
		if size += len(b.text); size > eyebrowBytes {
			break
		}
	}
	return blocks
}

// listItem marks an item of a list. One that has a heading is a section, which
// needs no mark.
func listItem(blocks []block) []block {
	if len(blocks) == 0 || blocks[0].level > 0 {
		return blocks
	}
	blocks[0].text, blocks[0].tight = "- "+blocks[0].text, true
	return blocks
}

// tableBlocks is a table's rows, one line each. Under a row of column headings
// each cell carries its column's, so a row read alone still says which column
// a value is in.
func tableBlocks(table *html.Node) []block {
	var out []block
	var columns []string
	first := true
	var rows func(*html.Node)
	rows = func(n *html.Node) {
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			if skipped(c) || c.Type != html.ElementNode {
				continue
			}
			if c.Data == "caption" {
				if text := wordsOf(c); text != "" {
					out = append(out, block{text: text})
				}
				continue
			}
			if c.Data != "tr" {
				rows(c)
				continue
			}
			cells, headings := cellsOf(c)
			if first && headings {
				columns = cells
			}
			line := rowLine(cells, columns, first && headings)
			first = false
			if line != "" {
				out = append(out, block{text: line, tight: len(out) > 0})
			}
		}
	}
	rows(table)
	return out
}

// layoutTable reports whether a table holds sections of a page, not values.
func layoutTable(n *html.Node) bool {
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if c.Type == html.ElementNode {
			switch c.Data {
			case "h1", "h2", "h3", "h4", "h5", "h6", "table", "pre":
				return true
			}
		}
		if layoutTable(c) {
			return true
		}
	}
	return false
}

// cellsOf is a row's cells, and whether it holds column headings: more than
// one cell with text, all of them th.
func cellsOf(row *html.Node) (cells []string, headings bool) {
	filled := 0
	headings = true
	for c := row.FirstChild; c != nil; c = c.NextSibling {
		if c.Type != html.ElementNode || c.Data != "th" && c.Data != "td" || skipped(c) {
			continue
		}
		text := wordsOf(c)
		if text != "" {
			filled++
			headings = headings && c.Data == "th"
		}
		cells = append(cells, text)
	}
	return cells, headings && filled > 1
}

func rowLine(cells, columns []string, isHeading bool) string {
	var parts []string
	for i, cell := range cells {
		if cell == "" {
			continue
		}
		if !isHeading && len(cells) == len(columns) && columns[i] != "" {
			cell = columns[i] + ": " + cell
		}
		parts = append(parts, cell)
	}
	return strings.Join(parts, " | ")
}

var blockElements = map[string]bool{
	"address": true, "article": true, "aside": true, "blockquote": true, "body": true, "br": true, "dd": true, "details": true,
	"dialog": true, "div": true, "dl": true, "dt": true, "fieldset": true, "figcaption": true, "figure": true, "h1": true,
	"h2": true, "h3": true, "h4": true, "h5": true, "h6": true, "header": true, "hgroup": true, "hr": true, "html": true,
	"li": true, "main": true, "ol": true, "p": true, "pre": true, "section": true, "summary": true, "table": true, "ul": true,
	"caption": true, "tbody": true, "td": true, "tfoot": true, "th": true, "thead": true, "tr": true,
}

// holdsBlock reports whether n is, or has under it, an element that starts a
// line of its own (a card that is one link).
func holdsBlock(n *html.Node) bool {
	if n.Type == html.ElementNode && blockElements[n.Data] {
		return true
	}
	for c := n.FirstChild; c != nil; c = c.NextSibling {
		if !skipped(c) && holdsBlock(c) {
			return true
		}
	}
	return false
}

// wordsOf is the text under n on one line.
func wordsOf(n *html.Node) string { return strings.Join(strings.Fields(rawText(n)), " ") }

func rawText(n *html.Node) string {
	var b strings.Builder
	pre := n.Data == "pre"
	var visit func(*html.Node)
	visit = func(n *html.Node) {
		if skipped(n) {
			return
		}
		if n.Type == html.TextNode {
			b.WriteString(n.Data)
			if !pre {
				b.WriteByte(' ') // two elements side by side are two words
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			visit(c)
		}
	}
	visit(n)
	return b.String()
}

// plainText is text without the marks and line breaks of its shape: what a
// search matches, so a phrase is found across a line break or a heading's
// marks as it reads on the page.
func plainText(text string) string {
	var b strings.Builder
	for line := range strings.Lines(text) {
		line = strings.TrimSpace(line)
		if h := headingLine(line); h != "" {
			line = h
		} else if strings.HasPrefix(line, "```") {
			continue
		} else {
			line = strings.TrimPrefix(line, "- ")
		}
		b.WriteString(line)
		b.WriteByte(' ')
	}
	return strings.Join(strings.Fields(b.String()), " ")
}

// headingLine is the text of a Markdown heading line, "" for any other line.
func headingLine(line string) string {
	rest := strings.TrimLeft(line, "#")
	if n := len(line) - len(rest); n < 1 || n > 6 || !strings.HasPrefix(rest, " ") {
		return ""
	}
	return strings.TrimSpace(rest)
}
