// "Typing…" in a chat from the moment the host took a message until something is
// posted there. A platform without it has no `typing`, and nothing happens.
const EVERY_MS = 4500, MOST_MS = 3 * 60_000;

export class Typing {
  constructor(platform, {every = EVERY_MS, most = MOST_MS} = {}) { Object.assign(this, {platform, every, most, chats: new Map()}); }

  start(chat) {
    if (!this.platform.typing || this.chats.has(chat.id)) return;
    const show = () => Promise.resolve(this.platform.typing(chat)).catch(() => {});
    const timer = setInterval(show, this.every), end = setTimeout(() => this.stop(chat), this.most);
    timer.unref?.(); end.unref?.();
    this.chats.set(chat.id, {timer, end});
    show();
  }

  stop(chat) {
    const on = this.chats.get(chat.id);
    if (!on) return;
    clearInterval(on.timer); clearTimeout(on.end);
    this.chats.delete(chat.id);
  }

  close() { for (const id of [...this.chats.keys()]) this.stop({id}); }
}
