package datapool

import (
	"bytes"
	"context"
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"
)

// A team's member that is no bound Soot works in what its team was given, and in
// nothing the workspace shares.
func TestTeamMemberWorksInItsTeamsCollectionsAlone(t *testing.T) {
	raw, _ := json.Marshal(binding{DatabaseURL: "sqlite://" + filepath.Join(t.TempDir(), "pool.db"), Namespace: "local", Soots: []string{"lead"}, Managers: []string{"lead"},
		Teams: map[string][]string{"shop": {"clerk"}, "farm": {"farmer"}}})
	call := func(soot, op string, in any) (string, error) {
		input, _ := json.Marshal(in)
		envelope, _ := json.Marshal(map[string]any{"api_version": "soot/v1", "hook": "tool.call", "operation": "data-pool_" + op, "soot": soot, "input": json.RawMessage(input)})
		var out bytes.Buffer
		err := Execute(context.Background(), op, bytes.NewReader(envelope), &out, string(raw))
		return out.String(), err
	}
	must := func(soot, op string, in any) string {
		t.Helper()
		out, err := call(soot, op, in)
		if err != nil {
			t.Fatal(soot, op, err)
		}
		return out
	}
	must("lead", "manage", manageInput{Action: "pool_create", Pool: "team-shop", Name: "Shop", Scope: "team", Subject: "shop", Level: "write", RequestID: "r1"})
	must("lead", "manage", manageInput{Action: "pool_create", Pool: "everyone", Name: "Everyone", Scope: "workspace", RequestID: "r2"})
	must("clerk", "write", map[string]any{"action": "upsert", "pool": "team-shop", "id": "hours", "title": "Hours", "content": "Open at nine.", "request_id": "w1"})
	if page := must("clerk", "pools", poolsInput{}); !strings.Contains(page, `"team-shop"`) || strings.Contains(page, `"everyone"`) {
		t.Fatal(page)
	}
	for _, denied := range []struct{ soot, pool string }{{"clerk", "everyone"}, {"farmer", "team-shop"}} {
		if out, err := call(denied.soot, "query", map[string]any{"action": "list", "pool": denied.pool}); err == nil {
			t.Fatal(denied, out)
		}
	}
	if out, err := call("stranger", "pools", poolsInput{}); err == nil {
		t.Fatal("a Soot of no team was let in: " + out)
	}
}

// The host makes a team's collection once, moves what is in it, and removes it.
func TestATeamsCollectionComesMovesAndGoes(t *testing.T) {
	ctx := context.Background()
	at := func(team string) string {
		raw, _ := json.Marshal(binding{DatabaseURL: "sqlite://" + filepath.Join(t.TempDir(), "pool.db"), Namespace: "local", Soots: []string{"lead"}, Managers: []string{"lead"}, Teams: map[string][]string{team: {"clerk"}}})
		return string(raw)
	}
	from, to := at("shop"), at("shop")
	for range 2 {
		if err := EnsureTeamPools(ctx, from, map[string][2]string{"shop": {"team-shop", "Shop"}}); err != nil {
			t.Fatal(err)
		}
	}
	call := func(raw, soot, op, in string) string {
		t.Helper()
		var out bytes.Buffer
		if err := Execute(ctx, op, strings.NewReader(`{"api_version":"soot/v1","hook":"tool.call","operation":"data-pool_`+op+`","soot":"`+soot+`","input":`+in+`}`), &out, raw); err != nil {
			t.Fatal(err)
		}
		return out.String()
	}
	call(from, "clerk", "write", `{"action":"upsert","pool":"team-shop","id":"hours","title":"Hours","content":"Open at nine.","request_id":"w1"}`)
	if got := call(from, knowledgeIdentity, "query", `{"action":"search","pool":"team-shop","query":"open"}`); !strings.Contains(got, `"hours"`) {
		t.Fatal("the reader of answers does not find it: " + got)
	}
	docs, err := TeamDocuments(ctx, from, "team-shop")
	if err != nil || len(docs) != 1 {
		t.Fatal(docs, err)
	}
	for range 2 { // asked again it adds nothing
		if taken, err := PutTeamDocuments(ctx, to, "shop", "team-shop", "Shop", docs, false); err != nil || len(taken) != 0 {
			t.Fatal(taken, err)
		}
	}
	if got := call(to, "clerk", "query", `{"action":"search","pool":"team-shop","query":"nine"}`); !strings.Contains(got, `"hours"`) {
		t.Fatal(got)
	}
	other := docs[0]
	other.Content, other.SHA256 = "Closed.", hash("Closed.")
	if taken, err := PutTeamDocuments(ctx, to, "shop", "team-shop", "Shop", []TeamDocument{other}, false); err != nil || len(taken) != 1 {
		t.Fatal(taken, err)
	}
	if err := RemoveTeamPool(ctx, to, "farm", "team-shop"); err != nil {
		t.Fatal(err)
	}
	if n, err := CountTeamDocuments(ctx, to, "team-shop"); err != nil || n != 1 {
		t.Fatal("another team's collection was removed", n, err)
	}
	if err := RemoveTeamPool(ctx, to, "shop", "team-shop"); err != nil {
		t.Fatal(err)
	}
	if n, err := CountTeamDocuments(ctx, to, "team-shop"); err != nil || n != 0 {
		t.Fatal(n, err)
	}
}
