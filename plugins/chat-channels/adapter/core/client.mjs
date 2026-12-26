// The host's answers as the inbound pipeline reads them: {status, body}. The calls
// themselves (retries, backoff, the credential) are the SDK's, in link.js.
import {ChannelError} from './link.js';
import {EXIT_OK, ExitError} from './errors.mjs';

export class HostClient {
  constructor(link) { this.link = link; }

  get(path) { return this.request('GET', path); }
  post(path, body, options) { return this.request('POST', path, body, options); }

  // A 429 that carries a sentence for the person (a pairing lockout) is final: we show
  // it instead of holding the chat for minutes.
  async request(method, path, body, {retryRateLimit = true} = {}) {
    const settled = ({status, body: said}) => status === 429 && (!retryRateLimit || Boolean(said?.reply || said?.toast || said?.notice));
    try { return {status: 200, body: await this.link.call(method, path, body, {settled}) ?? {}}; }
    catch (error) {
      const refused = error instanceof ChannelError && error.status >= 400 && error.code !== 'unavailable';
      if (!refused || error.status === 401) throw exitOf(error);
      return {status: error.status, body: error.body ?? {}};
    }
  }
}

// What a dead link means for this process (§2): a refused credential, a stream another
// process took over and a call given up because we are stopping all end it with exit 0.
export function exitOf(error) {
  if (!(error instanceof ChannelError)) return error;
  if (error.status === 401) return new ExitError(EXIT_OK, error.body?.code ?? 'credential_invalid');
  if (error.code === 'stream_taken') return new ExitError(EXIT_OK, 'stream_taken');
  if (error.code === 'unavailable' || error.code === 'closed') return new ExitError(EXIT_OK, 'stopping');
  return error;
}
