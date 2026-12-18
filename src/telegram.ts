import { Config } from './config';

/** Inline keyboard button: opens the Mini App, a URL, or sends a callback. */
export type Button = { text: string; web_app?: { url: string }; url?: string; callback_data?: string };

/** Escape text for Telegram's HTML parse mode. */
export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Minimal Telegram Bot API client (https://core.telegram.org/bots/api). */
export class Telegram {
  constructor(private readonly cfg: Config) {}

  async call<T = unknown>(method: string, body: Record<string, unknown> = {}): Promise<{ ok: boolean; result?: T; description?: string }> {
    try {
      const r = await fetch(`${this.cfg.telegramApiBase}/bot${this.cfg.botToken}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      const j = (await r.json().catch(() => null)) as { ok: boolean; result?: T; description?: string } | null;
      if (!j?.ok) console.warn(`[telegram] ${method} failed: ${j?.description ?? r.status}`);
      return j ?? { ok: false, description: `HTTP ${r.status}` };
    } catch (e) {
      console.warn(`[telegram] ${method} failed: ${(e as Error).message}`);
      return { ok: false, description: (e as Error).message };
    }
  }

  send(chatId: number | string, html: string, buttons?: Button[][]) {
    return this.call('sendMessage', {
      chat_id: chatId,
      text: html,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
    });
  }
}
