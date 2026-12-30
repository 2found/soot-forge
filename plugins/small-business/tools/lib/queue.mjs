// Reading an insert-only queue once: the rows after the cursor, oldest first. The cursor is the created_at of the last row
// read plus the ids already read at that instant, kept in `state`, so two rows of one instant are never lost or read twice.
import { getState, gte, setState } from './base.mjs';

/** State keys per queue; handoff_events keeps the names it always had. */
const KEYS = { handoff_events: ['events_cursor', 'events_done'], topic_events: ['topic_events_cursor', 'topic_events_done'] };

/** The rows not read before (at most 200). The cursor moves when the caller calls `done`, after it applied them. */
export async function readQueue(store, table) {
  const [cursorKey, doneKey] = KEYS[table], cursor = await getState(store, cursorKey), seen = new Set((await getState(store, doneKey)) ?? []);
  const rows = await store.query(table, cursor ? [gte('created_at', cursor)] : [], { order: 'created_at', desc: false, limit: 200 });
  const done = async () => {
    if (!rows.length) return;
    const last = rows[rows.length - 1].created_at;
    await setState(store, cursorKey, last);
    await setState(store, doneKey, rows.filter(r => r.created_at === last).map(r => r.id));
  };
  return { rows: rows.filter(r => !seen.has(r.id)), done };
}
