package datapool

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"time"
)

// A host that embeds the pool gives each of its teams a collection of its own:
// it makes it, moves it with the team, and removes it with the team. These are
// the host's own calls, made as the binding's manager; no tool reaches them.

// TeamDocument is one document on its way from one pool to another.
type TeamDocument struct {
	ID        string          `json:"id"`
	Title     string          `json:"title"`
	Source    string          `json:"source,omitempty"`
	Tags      []string        `json:"tags,omitempty"`
	Content   string          `json:"content"`
	SHA256    string          `json:"sha256"`
	UpdatedAt string          `json:"updated_at"`
	Writer    json.RawMessage `json:"writer,omitempty"`
}

// asManager opens the embedded pool of rawBinding as its manager.
func asManager(ctx context.Context, rawBinding string) (*service, error) {
	b, err := loadBinding(rawBinding)
	if err != nil {
		return nil, err
	}
	if !isSQLiteURL(b.DatabaseURL) {
		return nil, errors.New("a team's own collection needs the embedded pool")
	}
	return openService(ctx, b, b.Managers[0])
}

// EnsureTeamPools makes the collection of each team that has none. pools maps a
// bound team to the id and the name of its collection. What is there is left as
// it is, also when a person changed who may read it.
func EnsureTeamPools(ctx context.Context, rawBinding string, pools map[string][2]string) error {
	s, err := asManager(ctx, rawBinding)
	if err != nil {
		return err
	}
	defer s.close()
	var errs []error
	for team, pool := range pools {
		errs = append(errs, s.ensureTeamPool(ctx, team, pool[0], pool[1]))
	}
	return errors.Join(errs...)
}

func (s *service) ensureTeamPool(ctx context.Context, team, id, name string) error {
	if there, err := s.poolThere(ctx, id); there || err != nil {
		return err
	}
	public := true
	_, err := s.manageCollection(ctx, manageInput{Action: "pool_create", Pool: id, Name: name, Scope: "team", Subject: team, Level: "write", Public: &public, ownOfTeam: true, RequestID: "own-" + hash(team + time.Now().String())[:32]})
	return err
}

func (s *service) poolThere(ctx context.Context, id string) (there bool, err error) {
	err = s.db.view(ctx, func(tx dbTx) error {
		return tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM `+databaseSchema+`.pools WHERE id = $1)`, id).Scan(&there)
	})
	return there, err
}

// TeamDocuments are the documents of a collection, whole; none when it is not
// there.
func TeamDocuments(ctx context.Context, rawBinding, pool string) ([]TeamDocument, error) {
	s, err := asManager(ctx, rawBinding)
	if err != nil {
		return nil, err
	}
	defer s.close()
	out := []TeamDocument{}
	err = s.db.view(ctx, func(tx dbTx) error {
		rows, err := tx.Query(ctx, `SELECT `+documentColumns+` FROM `+databaseSchema+`.documents WHERE pool_id = $1 ORDER BY id`, pool)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			d, err := scanDocument(rows)
			if err != nil {
				return err
			}
			out = append(out, TeamDocument{ID: d.ID, Title: d.Title, Source: d.Source, Tags: d.Tags, Content: d.Content, SHA256: d.SHA256, UpdatedAt: d.UpdatedAt, Writer: jsonBytes(d.Writer)})
		}
		return rows.Err()
	})
	return out, err
}

// CountTeamDocuments is how many documents a collection holds.
func CountTeamDocuments(ctx context.Context, rawBinding, pool string) (n int64, err error) {
	s, err := asManager(ctx, rawBinding)
	if err != nil {
		return 0, err
	}
	defer s.close()
	err = s.db.view(ctx, func(tx dbTx) error {
		return tx.QueryRow(ctx, `SELECT count(*) FROM `+databaseSchema+`.documents WHERE pool_id = $1`, pool).Scan(&n)
	})
	return n, err
}

// PutTeamDocuments writes docs into the collection of a bound team, which it
// makes when it is missing. A document that is there with the same words is kept;
// one whose id holds other words is taken: then nothing is written and the ids
// are returned. With try nothing is written at all.
func PutTeamDocuments(ctx context.Context, rawBinding, team, pool, name string, docs []TeamDocument, try bool) (taken []string, err error) {
	for _, d := range docs {
		if !identifier.MatchString(d.ID) || !validText(d.Title, 256) || !validText(d.Content, maxContent) || hash(d.Content) != d.SHA256 {
			return nil, errors.New("a document that came with the team is not whole")
		}
	}
	s, err := asManager(ctx, rawBinding)
	if err != nil {
		return nil, err
	}
	defer s.close()
	have := map[string]string{}
	err = s.db.view(ctx, func(tx dbTx) error {
		rows, err := tx.Query(ctx, `SELECT id, sha256 FROM `+databaseSchema+`.documents WHERE pool_id = $1`, pool)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var id, sum string
			if err := rows.Scan(&id, &sum); err != nil {
				return err
			}
			have[id] = sum
		}
		return rows.Err()
	})
	if err != nil {
		return nil, err
	}
	add := []TeamDocument{}
	for _, d := range docs {
		switch sum, there := have[d.ID]; {
		case !there:
			add = append(add, d)
		case sum != d.SHA256:
			taken = append(taken, d.ID)
		}
	}
	if len(have)+len(add) > maxDocuments {
		return nil, errors.New("document limit reached")
	}
	if slices.Sort(taken); try || len(taken) > 0 || len(add) == 0 {
		return taken, nil
	}
	if err := s.ensureTeamPool(ctx, team, pool, name); err != nil {
		return nil, err
	}
	return nil, s.db.update(ctx, func(tx dbTx) error {
		for _, d := range add {
			at, err := time.Parse(time.RFC3339Nano, d.UpdatedAt)
			if err != nil {
				at = time.Now()
			}
			if _, err := tx.Exec(ctx, `INSERT INTO `+databaseSchema+`.documents
				(pool_id, id, title, source, tags, sha256, revision, updated_at, writer, origin, content, title_norm, content_norm, receipt)
				VALUES ($1,$2,$3,$4,$5,$6,1,$7,$8,$9,$10,$11,$12,'')`,
				pool, d.ID, d.Title, d.Source, jsonBytes(d.Tags), d.SHA256, at.UTC(), []byte(d.Writer), jsonBytes(nil), d.Content, normalize(d.Title), normalize(plainText(d.Content))); err != nil {
				return err
			}
		}
		return nil
	})
}

// RemoveTeamPool removes a collection that was made for team, with the
// collections under it and every document. Another's is left alone.
func RemoveTeamPool(ctx context.Context, rawBinding, team, pool string) error {
	s, err := asManager(ctx, rawBinding)
	if err != nil {
		return err
	}
	defer s.close()
	tree := []string{}
	err = s.db.view(ctx, func(tx dbTx) error {
		rows, err := tx.Query(ctx, `
			WITH RECURSIVE kids AS (
				SELECT id, 0 AS depth FROM `+databaseSchema+`.pools WHERE id = $1 AND scope = 'team' AND subject = $2
				UNION ALL
				SELECT p.id, k.depth + 1 FROM `+databaseSchema+`.pools p JOIN kids k ON p.parent = k.id
			)
			SELECT id FROM kids ORDER BY depth DESC`, pool, team)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var id string
			if err := rows.Scan(&id); err != nil {
				return err
			}
			tree = append(tree, id)
		}
		return rows.Err()
	})
	for _, id := range tree {
		if err == nil {
			_, err = s.manage(ctx, manageInput{Action: "pool_remove", Pool: id, RequestID: "gone-" + hash(id + time.Now().String())[:32]})
		}
	}
	return err
}
