package datapool

import (
	"context"
	"fmt"
	"slices"
	"strings"
)

// missingWrite names every required field a write left out, in one answer.
// Named one at a time, a Soot that sent only the action and a request ID was
// told "pool is required" over thirty times and never saw that the document
// itself was missing too.
func (s *service) missingWrite(ctx context.Context, in writeInput) error {
	if !slices.Contains([]string{"upsert", "append", "remove"}, in.Action) {
		return nil // writeShape names the action
	}
	var missing, how []string
	need := func(absent bool, field, hint string) {
		if absent {
			missing, how = append(missing, field), append(how, hint)
		}
	}
	if in.Pool == "" {
		writable := s.writablePools(ctx)
		if len(writable) == 0 {
			return fieldError{"pool", inputError{in.Action + ": pool is required, and this Soot may write to no collection; ask the operator to grant one"}}
		}
		need(true, "pool", "pool is required (this Soot has no default); it may write to: "+strings.Join(writable, ", "))
	}
	need(in.ID == "", "id", "id is required; choose a stable document ID such as note-2026-10-15")
	need(in.RequestID == "", "request_id", "request_id is required; one per intent, e.g. the id plus -1")
	if in.Action != "remove" {
		need(in.Content == "" && in.URL == "", "content", "content is required: the document's whole text, or an import url instead")
	}
	switch len(missing) {
	case 0:
		return nil
	case 1:
		return fieldError{missing[0], inputError{in.Action + ": " + how[0]}}
	}
	return fieldError{missing[0], inputError{fmt.Sprintf(
		"%s: this call left out %s. Another request_id changes nothing: send one call that carries all of them. %s",
		in.Action, strings.Join(missing, ", "), strings.Join(how, ". "))}}
}

// writablePools lists up to eight collections this Soot may write, so the next
// call can succeed without a detour through data-pool_pools.
func (s *service) writablePools(ctx context.Context) []string {
	var writable []string
	_ = s.db.view(ctx, func(tx dbTx) error {
		rows, err := tx.Query(ctx, `SELECT id FROM `+databaseSchema+`.pools ORDER BY id`)
		if err != nil {
			return err
		}
		candidates := []string{}
		for rows.Next() {
			var id string
			if err := rows.Scan(&id); err != nil {
				rows.Close()
				return err
			}
			candidates = append(candidates, id)
		}
		if err := rows.Err(); err != nil {
			rows.Close()
			return err
		}
		rows.Close()
		for _, id := range candidates {
			if len(writable) == 8 {
				break
			}
			ok, err := s.allowed(ctx, tx, id, "write")
			if err != nil {
				return err
			}
			if ok {
				writable = append(writable, id)
			}
		}
		return nil
	})
	return writable
}
