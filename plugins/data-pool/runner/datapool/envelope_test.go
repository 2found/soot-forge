package datapool

import (
	"bytes"
	"io"
	"net/http"
	"strings"
	"testing"
)

// A newer Soot names more about a run than this service knows (its project).
// The envelope still decodes; the model's input stays strict.
func TestGatewayIgnoresUnknownEnvelopeFieldsOnly(t *testing.T) {
	_, server := newTestGatewayWith(t, serverConfig{Storage: freshBinding(t)})
	post := func(body string) (int, string) {
		req, err := http.NewRequest(http.MethodPost, server.URL+"/v1/tool", bytes.NewReader([]byte(body)))
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Authorization", "Bearer "+managerToken)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		out, _ := io.ReadAll(res.Body)
		return res.StatusCode, string(out)
	}
	const head = `{"api_version":"soot/v1","hook":"tool.call","soot":"manager","operation":"data-pool_pools","project":"acme"`
	if code, out := post(head + `,"input":{}}`); code != http.StatusOK {
		t.Fatalf("a call about a project was refused: %d %s", code, out)
	}
	if code, out := post(head + `,"input":{"root":"/etc"}}`); code != http.StatusBadRequest || strings.Contains(out, "/etc") {
		t.Fatalf("an unknown input field was accepted: %d %s", code, out)
	}
	if code, _ := post(head + `,"input":{}} {}`); code != http.StatusBadRequest {
		t.Fatalf("two objects were accepted: %d", code)
	}
}
