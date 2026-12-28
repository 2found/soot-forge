// @tofound/soot-sdk/channel/link, bundled by scripts/sync-channel-link.mjs

// contrib/sdk/typescript/dist/channel/errors.js
var ChannelError = class extends Error {
  code;
  status;
  /** The host's error body when there was one. */
  body;
  /** Seconds the host asked to wait (429/503), when given. */
  retryAfter;
  constructor(code, status, message, body) {
    super(message ?? body?.error ?? code);
    this.name = "ChannelError";
    this.code = code;
    this.status = status;
    if (body)
      this.body = body;
    if (typeof body?.retry_after === "number")
      this.retryAfter = body.retry_after;
  }
  /**
   * Fatal refusals are never retried by the SDK: the credential is gone or
   * refused (401), the call is not allowed (403), or the request is wrong
   * (400/404/405/409/413/422). Network errors, 429, 5xx and `409 stream_taken`
   * (the host still holds an earlier stream) are transient.
   */
  get fatal() {
    if (this.status === 0)
      return !["unavailable", "network"].includes(this.code);
    if (this.code === "stream_taken")
      return false;
    return this.status < 500 && this.status !== 429 && this.status !== 408;
  }
};
async function errorFromResponse(res) {
  let body;
  try {
    const parsed = await res.json();
    if (parsed && typeof parsed === "object" && typeof parsed.code === "string")
      body = parsed;
  } catch {
  }
  const retry = Number(res.headers.get("retry-after"));
  if (body && body.retry_after === void 0 && Number.isFinite(retry) && retry > 0)
    body = { ...body, retry_after: retry };
  return new ChannelError(body?.code ?? (res.status >= 500 ? "unavailable" : `http_${res.status}`), res.status, body?.error ?? `HTTP ${res.status}`, body);
}

// contrib/sdk/typescript/dist/channel/sse.js
async function* readSSE(body, o = {}) {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: o.fatal === true });
  const max = o.maxFrame ?? Infinity;
  let tail = "", size = 0, cr = false;
  let event = "", data = [], id;
  try {
    for (; ; ) {
      const { value, done } = await reader.read();
      if (done)
        return;
      o.onBytes?.();
      let text = decoder.decode(value, { stream: true });
      if (text === "")
        continue;
      if (cr && text.startsWith("\n"))
        text = text.slice(1);
      cr = text.endsWith("\r");
      const lines = text.split(/\r\n|\r|\n/);
      lines[0] = tail + lines[0];
      tail = lines.pop();
      for (const line of lines) {
        size += line.length + 1;
        if (size > max)
          throw new Error("event stream frame limit");
        if (line === "") {
          if (data.length || id !== void 0)
            yield { event: data.length ? event || "message" : "", data: data.join("\n"), ...id !== void 0 ? { id } : {} };
          event = "";
          data = [];
          id = void 0;
          size = 0;
          continue;
        }
        const colon = line.indexOf(":");
        if (colon === 0)
          continue;
        const field = colon < 0 ? line : line.slice(0, colon);
        const raw = colon < 0 ? "" : line.slice(colon + 1), val = raw.startsWith(" ") ? raw.slice(1) : raw;
        if (field === "event")
          event = val;
        else if (field === "data")
          data.push(val);
        else if (field === "id")
          id = val;
      }
      if (size + tail.length > max)
        throw new Error("event stream frame limit");
    }
  } finally {
    reader.cancel().catch(() => {
    });
  }
}

// contrib/sdk/typescript/dist/channel/timing.js
var timing = {
  /** First backoff step and cap for network/5xx retries (1 s → 60 s, jitter). */
  backoffMinMs: 1e3,
  backoffMaxMs: 6e4,
  /** Attempts for one POST/GET before `unavailable` (same request_id each time). */
  maxAttempts: 6,
  /** One call without its whole answer. Longer than any the host takes, pictures included. */
  callMs: 12e4,
  /** No bytes for this long on an open stream → reconnect (45 s). */
  idleMs: 45e3,
  /** A stream that ends sooner with no event is no stream: reconnect with backoff. */
  streamMinMs: 5e3,
  /** Consecutive SSE failures before falling back to long-poll. */
  sseFailuresBeforePoll: 3,
  /** How long a fallback stays on long-poll before trying SSE again. */
  pollWindowMs: 6e4,
  /** Wait between empty outbox pages while long-polling. */
  pollIntervalMs: 2e3,
  /** Acks issued within this window go out as one AckRequest (≤ 100). */
  ackLingerMs: 25,
  /** Status report while open, also without a stream (at most once a minute). */
  statusIntervalMs: 6e4
};
function backoff(attempt, minMs = timing.backoffMinMs, maxMs = timing.backoffMaxMs) {
  const base = Math.min(maxMs, minMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(base / 2 + Math.random() * (base / 2));
}
function sleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted)
      return resolve();
    const t = setTimeout(done, ms);
    function done() {
      clearTimeout(t);
      signal?.removeEventListener("abort", done);
      resolve();
    }
    signal?.addEventListener("abort", done, { once: true });
  });
}

// contrib/sdk/typescript/dist/channel/link.js
var _a;
function isRunEvent(e) {
  return typeof e.seq !== "number" && typeof e.active === "boolean";
}
var ChannelLink = class {
  #o;
  #life = new AbortController();
  #streaming = false;
  // seq → receipt of items yielded and not yet acked.
  #outstanding = /* @__PURE__ */ new Map();
  // Seqs whose ack was issued (queued or in flight): never yielded again, even
  // when a reconnect redelivers them before the ack lands (R4).
  #acking = /* @__PURE__ */ new Set();
  // Seqs acked above the cursor; at or below it the cursor itself dedupes.
  #acked = /* @__PURE__ */ new Set();
  #maxYielded = 0;
  // Resume floor: the highest seq below which every yielded item is acked.
  #cursor;
  #batch = [];
  #flushTimer;
  /** Ack requests on the wire: `close()` waits for them. */
  #flushing = /* @__PURE__ */ new Set();
  #closing;
  // The last report given, one post in flight at a time, so the
  // host's last write is the latest state.
  #status;
  #posting;
  #statusTimer;
  #reportsOff = false;
  constructor(o) {
    this.#o = o;
    this.#cursor = o.cursor;
  }
  get closed() {
    return this.#life.signal.aborted;
  }
  /** One JSON call. Transient failures (network, no answer in time, 429, 5xx) retry with the same body; fatal ones throw at once. */
  call(method, path, body, o = {}) {
    return this.#call(method, path, body, o, false);
  }
  /**
   * Every outbox item of the binding (all senders and conversations), plus
   * `run` events. SSE first, long-poll (`GET /v1/channel/outbox`) as fallback;
   * a reconnect resumes after the last acked `seq`, so an item that was not
   * acked is delivered again, and an acked one is not; nor is one whose ack was
   * already issued. `409 stream_taken` is retried with backoff 1 s → 60 s, never
   * by long-polling around it, unless the link is `replaceable`. Ends on
   * `close()` or `signal`; throws `ChannelError` on a fatal refusal.
   */
  async *stream(o = {}) {
    if (this.closed)
      throw new ChannelError("closed", 0, "the adapter is closed");
    if (this.#streaming)
      throw new ChannelError("stream_busy", 0, "this adapter already has an open stream");
    this.#streaming = true;
    const stop = new AbortController();
    const onStop = () => stop.abort();
    this.#life.signal.addEventListener("abort", onStop, { once: true });
    o.signal?.addEventListener("abort", onStop, { once: true });
    if (o.signal?.aborted)
      stop.abort();
    let failures = 0;
    let taken = 0;
    let empty = 0;
    let pollUntil = 0;
    let lost = false;
    let dead;
    const drop = (detail) => {
      lost = true;
      this.#o.onState?.("degraded", detail);
    };
    try {
      while (!stop.signal.aborted) {
        if (lost) {
          lost = false;
          await this.#o.beforeReconnect?.();
          if (stop.signal.aborted)
            return;
        }
        if (Date.now() < pollUntil) {
          let after = this.#cursor ?? 0;
          while (!stop.signal.aborted && Date.now() < pollUntil) {
            let page;
            try {
              page = await this.call("GET", `/v1/channel/outbox?after=${after}`, void 0, { signal: stop.signal, retry: false });
            } catch (e) {
              if (stop.signal.aborted)
                return;
              if (e instanceof ChannelError && e.fatal)
                throw e;
              this.#o.onState?.("degraded", "outbox_unavailable");
              await sleep(this.#wait(e, ++failures), stop.signal);
              continue;
            }
            failures = 0;
            this.#o.onState?.("connected");
            let fresh = 0;
            for (const item of page.items ?? []) {
              after = Math.max(after, item.seq);
              if (this.#seen(item))
                continue;
              fresh++;
              yield item;
              if (stop.signal.aborted)
                return;
            }
            if (typeof page.next_after === "number")
              after = Math.max(after, page.next_after);
            if (fresh === 0)
              await sleep(this.#time("pollIntervalMs"), stop.signal);
          }
          continue;
        }
        const conn = new AbortController();
        const abortConn = () => conn.abort();
        stop.signal.addEventListener("abort", abortConn, { once: true });
        let idle;
        let silent = false;
        const touch = () => {
          clearTimeout(idle);
          idle = setTimeout(() => {
            silent = true;
            conn.abort();
          }, this.#time("idleMs"));
        };
        try {
          let res;
          try {
            const headers = { authorization: this.#auth, accept: "text/event-stream" };
            if (this.#cursor !== void 0)
              headers["last-event-id"] = String(this.#cursor);
            touch();
            res = await this.#o.fetch(`${this.#o.base}/v1/channel/outbox/stream`, { method: "GET", headers, signal: conn.signal });
          } catch (e) {
            if (stop.signal.aborted)
              return;
            drop("stream_unavailable");
            if (++failures >= this.#time("sseFailuresBeforePoll")) {
              pollUntil = Date.now() + this.#time("pollWindowMs");
              failures = 0;
              continue;
            }
            await sleep(this.#backoff(failures), stop.signal);
            continue;
          }
          if (!res.ok) {
            const err = await errorFromResponse(res);
            if (err.code === "stream_taken") {
              if (this.#o.replaceable)
                throw err;
              await sleep(this.#wait(err, ++taken), stop.signal);
              continue;
            }
            if ([404, 405, 501].includes(res.status) && err.code !== "auth_revoked") {
              pollUntil = Date.now() + this.#time("pollWindowMs");
              continue;
            }
            if (err.fatal)
              throw err;
            drop("stream_unavailable");
            if (++failures >= this.#time("sseFailuresBeforePoll")) {
              pollUntil = Date.now() + this.#time("pollWindowMs");
              failures = 0;
              continue;
            }
            await sleep(this.#wait(err, failures), stop.signal);
            continue;
          }
          if (!res.body || !(res.headers.get("content-type") ?? "").includes("text/event-stream")) {
            res.body?.cancel().catch(() => {
            });
            pollUntil = Date.now() + this.#time("pollWindowMs");
            continue;
          }
          failures = 0;
          taken = 0;
          this.#o.onState?.("connected");
          const opened = Date.now();
          let used = false;
          try {
            for await (const ev of readSSE(res.body, { onBytes: touch })) {
              used = true;
              const data = parse(ev.data);
              if (ev.event === "error") {
                const body = data;
                const code = body?.code ?? "stream_error";
                throw new ChannelError(code, code === "auth_revoked" || code === "unauthorized" ? 401 : 0, body?.error, body);
              }
              if (ev.event === "run" && data) {
                yield data;
              } else if (ev.event === "item" && data) {
                if (this.#seen(data))
                  continue;
                yield data;
              }
              if (stop.signal.aborted)
                return;
            }
          } catch (e) {
            if (e instanceof ChannelError)
              throw e;
            if (stop.signal.aborted)
              return;
            drop(silent ? "stream_silent" : "stream_dropped");
            await sleep(this.#backoff(++failures), stop.signal);
            continue;
          }
          empty = used || Date.now() - opened >= this.#time("streamMinMs") ? 0 : empty + 1;
          if (empty > 0)
            await sleep(this.#backoff(empty), stop.signal);
        } finally {
          clearTimeout(idle);
          stop.signal.removeEventListener("abort", abortConn);
          conn.abort();
        }
      }
    } catch (e) {
      if (e instanceof ChannelError)
        dead = e;
      throw e;
    } finally {
      this.#life.signal.removeEventListener("abort", onStop);
      o.signal?.removeEventListener("abort", onStop);
      this.#streaming = false;
      if (dead?.status === 401)
        this.#stopReports();
      else if (dead)
        this.#o.onState?.("degraded", dead.code);
      else
        this.#o.onState?.("connected");
    }
  }
  /**
   * Receipt for the item with this `seq`. Acks issued together go
   * out as one batch. Until an item is acked (or its ack issued), a reconnect
   * delivers it again. If the ack itself fails, the promise rejects and the item
   * stays outstanding.
   */
  ack(seq, status, o = {}) {
    if (this.#acking.has(seq))
      return Promise.reject(new ChannelError("already_acked", 0, `seq ${seq} is already being acked`));
    const receipt = this.#outstanding.get(seq);
    if (receipt !== void 0) {
      for (const s of this.#acking)
        if (this.#outstanding.get(s) === receipt)
          return Promise.reject(new ChannelError("already_acked", 0, `seq ${seq} is already being acked (as seq ${s})`));
    }
    if (receipt === void 0) {
      const done = this.#acked.has(seq) || this.#cursor !== void 0 && seq <= this.#cursor;
      return Promise.reject(new ChannelError(done ? "already_acked" : "unknown_seq", 0, `no outstanding item with seq ${seq}`));
    }
    if (!["delivered", "failed", "skipped", "unknown"].includes(status)) {
      return Promise.reject(new ChannelError("invalid_request", 0, `status ${String(status)} is not an ack status`));
    }
    if (this.closed)
      return Promise.reject(new ChannelError("closed", 0, "the adapter is closed"));
    const entry = { receipt_id: receipt, status };
    if (o.platform_message_ids?.length)
      entry.platform_message_ids = [...o.platform_message_ids];
    if (status === "failed")
      entry.error = { code: (o.reason ?? "failed").slice(0, 64), retryable: o.retryable === true };
    this.#acking.add(seq);
    return new Promise((resolve, reject) => {
      this.#batch.push({ seq, entry, resolve, reject });
      if (this.#batch.length >= 100)
        void this.#flush();
      else if (!this.#flushTimer)
        this.#flushTimer = setTimeout(() => void this.#flush(), this.#time("ackLingerMs"));
    });
  }
  /**
   * Posts this state, and again once a minute until `close()`. Posts
   * never overlap: a change during a post is sent right after it, so a late
   * `degraded` cannot land after a newer `connected`. Resolves when the latest
   * state is posted; rejects when that post failed. A refused credential stops
   * all reports.
   */
  report(status, o = {}) {
    if (this.closed || this.#reportsOff)
      return Promise.resolve();
    this.#status = status;
    this.#posting ??= this.#post(o.retry !== false).finally(() => {
      this.#posting = void 0;
    });
    return this.#posting;
  }
  /** Ends the stream and the status reports and refuses further calls. Resolves when every ack given before it is answered, so the process may exit then. */
  close() {
    return this.#closing ??= this.#close();
  }
  // ── internals ──────────────────────────────────────────────────────────
  get #auth() {
    return `Bearer ${this.#o.secret}`;
  }
  #time(name) {
    return this.#o.timing?.[name] ?? timing[name];
  }
  #backoff(attempt) {
    return backoff(attempt, this.#time("backoffMinMs"), this.#time("backoffMaxMs"));
  }
  #wait(e, attempt) {
    return e instanceof ChannelError && e.retryAfter ? e.retryAfter * 1e3 : this.#backoff(attempt);
  }
  /** Records a streamed item; true when it must not be yielded (acked, or its ack issued). */
  #seen(item) {
    if (typeof item?.seq !== "number" || typeof item.receipt_id !== "string")
      return true;
    if (this.#acking.has(item.seq) || this.#acked.has(item.seq))
      return true;
    for (const seq of this.#acking)
      if (this.#outstanding.get(seq) === item.receipt_id)
        return true;
    if (this.#cursor !== void 0 && item.seq <= this.#cursor && !this.#outstanding.has(item.seq))
      return true;
    this.#outstanding.set(item.seq, item.receipt_id);
    this.#maxYielded = Math.max(this.#maxYielded, item.seq);
    return false;
  }
  async #close() {
    clearInterval(this.#statusTimer);
    this.#life.abort();
    while (this.#batch.length)
      void this.#flush();
    await Promise.all(this.#flushing);
  }
  #flush() {
    clearTimeout(this.#flushTimer);
    this.#flushTimer = void 0;
    const batch = this.#batch.splice(0, 100);
    if (this.#batch.length)
      this.#flushTimer = setTimeout(() => void this.#flush(), 0);
    if (!batch.length)
      return Promise.resolve();
    const sent = this.#call("POST", "/v1/channel/outbox/ack", { acks: batch.map((p) => p.entry) }, {}, true).then((result) => {
      for (const p of batch) {
        for (const [seq, receipt] of this.#outstanding) {
          if (receipt === p.entry.receipt_id) {
            this.#outstanding.delete(seq);
            this.#acked.add(seq);
          }
        }
        this.#outstanding.delete(p.seq);
        this.#acking.delete(p.seq);
        this.#acked.add(p.seq);
      }
      this.#advance();
      for (const p of batch)
        p.resolve(result);
    }, (err) => {
      for (const p of batch)
        this.#acking.delete(p.seq);
      for (const p of batch)
        p.reject(err);
    }).finally(() => {
      this.#flushing.delete(sent);
    });
    this.#flushing.add(sent);
    return sent;
  }
  #advance() {
    let floor = this.#maxYielded;
    for (const seq of this.#outstanding.keys())
      floor = Math.min(floor, seq - 1);
    if (floor > (this.#cursor ?? 0)) {
      this.#cursor = floor;
      this.#o.onCursor?.(floor);
    }
    const cursor = this.#cursor;
    if (cursor !== void 0) {
      for (const seq of this.#acked)
        if (seq <= cursor)
          this.#acked.delete(seq);
    }
  }
  async #post(retry) {
    for (; ; ) {
      const status = this.#status;
      let failed;
      try {
        await this.call("POST", "/v1/channel/status", status, { retry });
      } catch (e) {
        failed = e;
        if (e instanceof ChannelError && (e.status === 401 || e.status === 403))
          this.#stopReports();
      }
      if (!failed)
        this.#statusTimer ??= _a.#ticker(new WeakRef(this), this.#time("statusIntervalMs"));
      if (status !== this.#status && !this.closed && !this.#reportsOff)
        continue;
      if (failed)
        throw failed;
      return;
    }
  }
  #stopReports() {
    this.#reportsOff = true;
    clearInterval(this.#statusTimer);
  }
  /**
   * The minute report. The timer holds the link weakly, so an adapter dropped
   * without `close()` is collected and its reports stop.
   */
  static #ticker(ref, everyMs) {
    const timer = setInterval(() => {
      const link = ref.deref();
      if (link?.closed === false && link.#status)
        link.report({ ...link.#status }, { retry: false }).catch(() => {
        });
      else
        clearInterval(timer);
    }, everyMs);
    timer.unref?.();
    return timer;
  }
  async #call(method, path, body, o, afterClose) {
    const attempts = this.#o.attempts ?? this.#time("maxAttempts");
    let attempt = 0;
    for (; ; ) {
      if (this.closed && !afterClose)
        throw new ChannelError("closed", 0, "the adapter is closed");
      attempt++;
      let err;
      try {
        const headers = { authorization: this.#auth, accept: "application/json" };
        if (body !== void 0)
          headers["content-type"] = "application/json";
        const timeout = AbortSignal.timeout(this.#time("callMs"));
        const res = await this.#o.fetch(`${this.#o.base}${path}`, {
          method,
          headers,
          ...body !== void 0 ? { body: JSON.stringify(body) } : {},
          signal: o.signal ? AbortSignal.any([timeout, o.signal]) : timeout
        });
        if (res.ok)
          return await res.json();
        err = await errorFromResponse(res);
      } catch (e) {
        if (e instanceof ChannelError)
          throw e;
        if (o.signal?.aborted)
          throw e;
        err = new ChannelError("network", 0, e instanceof Error ? e.message : String(e));
      }
      if (err.fatal || o.retry === false || o.settled?.(err))
        throw err;
      if (attempt >= attempts || this.#o.lastTry?.aborted)
        throw new ChannelError("unavailable", err.status, `gave up after ${attempt} attempts: ${err.message}`, err.body);
      this.#o.onRetry?.(err, path);
      const wake = afterClose ? void 0 : this.#o.lastTry ? AbortSignal.any([this.#life.signal, this.#o.lastTry]) : this.#life.signal;
      await sleep(this.#wait(err, attempt), wake);
    }
  }
};
_a = ChannelLink;
function parse(data) {
  try {
    return JSON.parse(data);
  } catch {
    return void 0;
  }
}
export {
  ChannelError,
  ChannelLink,
  backoff,
  isRunEvent,
  sleep
};
