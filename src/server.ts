import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { Bot } from './bot';
import { Config, loadConfig } from './config';
import { Flip } from './flip';
import { Telegram } from './telegram';

const same = (a: string | undefined, b: string) => !!a && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

async function readJson(req: IncomingMessage, limit = 256 * 1024): Promise<any> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > limit) throw new Error('body too large');
    chunks.push(c as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function reply(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

/**
 * HTTP endpoints:
 *  POST /telegram/webhook  updates from Telegram (checked with the webhook secret header)
 *  POST /v1/notify         alerts from the flip API (checked with the service key)
 *  GET  /health
 */
export function buildServer(cfg: Config, bot = new Bot(cfg, new Telegram(cfg), new Flip(cfg))): Server {
  return createServer(async (req, res) => {
    try {
      const url = (req.url ?? '').split('?')[0];
      if (req.method === 'GET' && url === '/health') return reply(res, 200, { ok: true, bot: cfg.botUsername });
      if (req.method === 'POST' && url === '/telegram/webhook') {
        if (!same(req.headers['x-telegram-bot-api-secret-token'] as string | undefined, cfg.webhookSecret)) return reply(res, 401, { ok: false });
        const update = await readJson(req);
        // Answer Telegram at once; handle the update after, so a slow API never causes retries.
        reply(res, 200, { ok: true });
        await bot.handle(update);
        return;
      }
      if (req.method === 'POST' && url === '/v1/notify') {
        if (!same(req.headers['x-service-key'] as string | undefined, cfg.serviceKey)) return reply(res, 401, { ok: false });
        const b = await readJson(req);
        if (typeof b.chatId !== 'string' || typeof b.text !== 'string' || !b.text || b.text.length > 3500) return reply(res, 400, { ok: false, error: 'chatId and text are required' });
        const button = b.button && typeof b.button.text === 'string' && typeof b.button.path === 'string' && b.button.path.startsWith('/') ? b.button : undefined;
        const r = await bot.notify(b.chatId, b.text, button);
        return reply(res, r.ok ? 200 : 502, { ok: r.ok });
      }
      reply(res, 404, { ok: false });
    } catch (e) {
      if (!res.headersSent) reply(res, 400, { ok: false, error: (e as Error).message });
    }
  });
}

if (require.main === module) {
  const cfg = loadConfig();
  buildServer(cfg).listen(cfg.port, () => console.log(`flip-telegram-bot @${cfg.botUsername} listening on :${cfg.port}`));
}
