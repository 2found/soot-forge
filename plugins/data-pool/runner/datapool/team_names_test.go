package datapool

import (
	"context"
	"testing"
)

// A store an older build made, where a team was a group, keeps who may read
// each collection, and the second open leaves it alone.
func TestOpeningAnOlderSchemaCallsAGroupATeam(t *testing.T) {
	b := freshBinding(t)
	b.Teams = map[string][]string{"creative": {"writer"}}
	s, err := openService(context.Background(), b, "manager")
	if err != nil {
		t.Fatal(err)
	}
	invoke(t, s, "manage", manageInput{Action: "pool_create", Pool: "kb", Name: "KB", Scope: "team", Subject: "creative", Level: "write", RequestID: "kb"})
	writeDoc(t, s, "kb", "doc", "doc-1", `typed "group_id": by hand`)
	for _, q := range []string{
		`UPDATE data_pool.grants SET subject = '@group/creative' WHERE subject = '@team/creative'`,
		`UPDATE data_pool.pools SET scope = 'group' WHERE scope = 'team'`,
		`ALTER TABLE data_pool.activity RENAME COLUMN target_team TO target_group`,
		`UPDATE data_pool.meta SET value = '2' WHERE key = 'schema_version'`,
	} {
		rawExec(t, s.db, q, "")
	}
	s.close()
	for range 2 {
		again, err := openService(context.Background(), b, "writer")
		if err != nil {
			t.Fatal(err)
		}
		read := invoke(t, again, "query", queryInput{Action: "read", Pool: "kb", ID: "doc"}).(map[string]any)
		if read["content"] != `typed "group_id": by hand` {
			t.Fatal(read)
		}
		again.close()
	}
	s, err = openService(context.Background(), b, "manager")
	if err != nil {
		t.Fatal(err)
	}
	defer s.close()
	d := invoke(t, s, "pools", poolsInput{Pool: "kb"}).(map[string]any)
	if d["team_grants"].(map[string]string)["creative"] != "write" || d["pool"].(pool).Scope != "team" {
		t.Fatalf("collection = %v", d)
	}
}
