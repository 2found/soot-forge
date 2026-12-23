package datapool

import (
	"context"
	"errors"
)

// moveTeamNames is schema 3: a team was called a group, in the subjects of
// grants, in a collection's scope, in the activity log and in the origin of
// what was written. It runs once, in the transaction that records the version,
// on a store an older build made; a new store has no version yet and the new
// names already. Text inside a document is an escaped string and stays as it
// was.
func moveTeamNames(ctx context.Context, tx dbTx, cast string) error {
	rows, err := tx.Query(ctx, `SELECT value FROM `+databaseSchema+`.meta WHERE key = 'schema_version'`)
	if err != nil {
		return err
	}
	var version string
	if rows.Next() {
		err = rows.Scan(&version)
	}
	rows.Close()
	if err = errors.Join(err, rows.Err()); err != nil || version == "" || version >= "3" {
		return err
	}
	for _, statement := range []string{
		`UPDATE ` + databaseSchema + `.grants SET subject = '@team/' || substr(subject, 8) WHERE subject LIKE '@group/%'`,
		`UPDATE ` + databaseSchema + `.pools SET scope = 'team' WHERE scope = 'group'`,
		`ALTER TABLE ` + databaseSchema + `.activity RENAME COLUMN target_group TO target_team`,
		renameOrigin(`documents`, `origin`, cast),
		renameOrigin(`receipts`, `origin`, cast),
		renameOrigin(`receipts`, `document`, cast),
		renameOrigin(`references_log`, `origin`, cast),
	} {
		if _, err := tx.Exec(ctx, statement); err != nil {
			return err
		}
	}
	return nil
}

func renameOrigin(table, column, cast string) string {
	text := `CAST(` + column + ` AS text)`
	return `UPDATE ` + databaseSchema + `.` + table + ` SET ` + column + ` = CAST(replace(` + text + `, '"group_id":', '"team_id":') AS ` + cast + `) WHERE ` + text + ` LIKE '%"group_id":%'`
}
