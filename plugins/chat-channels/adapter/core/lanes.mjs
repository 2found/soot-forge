// Work of one chat runs in order, chats beside each other: a slow picture or a
// host that answers late in one chat never holds another.
export class Lanes {
  constructor() { this.tails = new Map(); }

  // Resolves as `work` does, after everything given before for `key`.
  run(key, work) {
    const done = (this.tails.get(key) ?? Promise.resolve()).then(work);
    const tail = done.catch(() => {}).finally(() => { if (this.tails.get(key) === tail) this.tails.delete(key); });
    this.tails.set(key, tail);
    return done;
  }

  idle() { return Promise.all([...this.tails.values()]); }
}
