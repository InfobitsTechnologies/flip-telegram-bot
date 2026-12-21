import { Config } from './config';

export interface LiveRound {
  id: string;
  mode: 'beta' | 'paid';
  currentPriceSantim: number;
  secondsLeft: number;
  bidCount: number;
  progressPct: number;
  product: { name: string; retailSantim: number };
  merchant: { businessName: string };
}

/** The flip API: public round data, plus internal endpoints guarded by the service key. */
export class Flip {
  constructor(private readonly cfg: Config) {}

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const r = await fetch(this.cfg.flipApiUrl + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-service-key': this.cfg.serviceKey },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`flip ${method} ${path}: ${r.status}`);
    return (await r.json()) as T;
  }

  liveRounds() {
    return this.req<LiveRound[]>('GET', '/v1/rounds?state=live');
  }

  upcomingRounds() {
    return this.req<LiveRound[]>('GET', '/v1/rounds?state=upcoming');
  }

  /**
   * The person shared their own number. `code` is set when a sign-in for that number is waiting (asked for on
   * the website): the complete message with a fresh code, in the person's language, to send as-is in this chat.
   */
  saveContact(telegramUserId: number, chatId: number, phone: string) {
    return this.req<{ ok: boolean; reason?: string; code?: string }>('POST', '/v1/internal/telegram/contact', { telegramUserId, chatId, phone });
  }

  seen(telegramUserId: number, chatId: number) {
    return this.req<{ linked: boolean; notify: boolean }>('POST', '/v1/internal/telegram/seen', { telegramUserId, chatId });
  }

  toggleAlerts(telegramUserId: number) {
    return this.req<{ linked: boolean; notify: boolean }>('POST', '/v1/internal/telegram/alerts/toggle', { telegramUserId });
  }
}
