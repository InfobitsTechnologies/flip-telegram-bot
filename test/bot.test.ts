import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, Server } from 'node:http';
// Tests run against the compiled output (`pnpm test` builds first).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildServer } = require('../dist/server.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { loadConfig } = require('../dist/config.js');

const SECRET = 'webhook-secret-1';
const KEY = 'service-key-1';
const tgCalls: { method: string; body: any }[] = [];
const flipCalls: { path: string; key: string | undefined; body: any }[] = [];
let live: any[] = [];
let linked = true;
let notify = true;
let contactCode: string | undefined; // the API's waiting sign-in code message for a shared number
let contactFails = false;
let servers: Server[] = [];
let base = '';

const listen = (s: Server) => new Promise<number>((r) => s.listen(0, '127.0.0.1', () => r((s.address() as any).port)));
const body = (req: any) => new Promise<any>((r) => { let b = ''; req.on('data', (c: any) => (b += c)); req.on('end', () => r(b ? JSON.parse(b) : {})); });
const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const hook = async (update: unknown, secret = SECRET) => {
  const r = await fetch(`${base}/telegram/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': secret }, body: JSON.stringify(update) });
  await wait();
  return r.status;
};
const last = (method = 'sendMessage') => [...tgCalls].reverse().find((c) => c.method === method)!.body;
const user = { id: 501, first_name: 'Abel', language_code: 'en' };
const msg = (text: string, from: any = user) => ({ message: { chat: { id: from.id, type: 'private' }, from, text } });
const share = (from: any = user, phone = '251911000111') => hook({ message: { chat: { id: from.id, type: 'private' }, from, contact: { user_id: from.id, phone_number: phone } } });
/** The sendMessage bodies sent since the tgCalls index `from`. */
const sentSince = (from: number) => tgCalls.slice(from).filter((c) => c.method === 'sendMessage').map((c) => c.body);

beforeAll(async () => {
  const tg = createServer(async (req, res) => {
    tgCalls.push({ method: String(req.url).split('/').pop()!, body: await body(req) });
    res.setHeader('content-type', 'application/json');
    res.end('{"ok":true,"result":{}}');
  });
  const flip = createServer(async (req, res) => {
    const b = await body(req);
    flipCalls.push({ path: String(req.url), key: req.headers['x-service-key'] as string, body: b });
    res.setHeader('content-type', 'application/json');
    if (req.url?.startsWith('/v1/rounds')) return res.end(JSON.stringify(req.url.includes('live') ? live : []));
    if (req.url === '/v1/internal/telegram/contact') {
      if (contactFails) { res.statusCode = 500; return res.end('{}'); }
      return res.end(JSON.stringify(!b.phone.startsWith('251') ? { ok: false, reason: 'not_ethiopian' } : contactCode === undefined ? { ok: true } : { ok: true, code: contactCode }));
    }
    if (req.url === '/v1/internal/telegram/seen') return res.end(JSON.stringify({ linked, notify }));
    if (req.url === '/v1/internal/telegram/alerts/toggle') { if (linked) notify = !notify; return res.end(JSON.stringify({ linked, notify: linked && notify })); }
    res.statusCode = 404; res.end('{}');
  });
  servers = [tg, flip];
  const [tgPort, flipPort] = [await listen(tg), await listen(flip)];
  const cfg = loadConfig({
    TELEGRAM_BOT_TOKEN: '1:test', TELEGRAM_BOT_USERNAME: '@flip_test_bot', TELEGRAM_WEBHOOK_SECRET: SECRET,
    APP_WEB_URL: 'https://app.flip.test/', FLIP_API_URL: `http://127.0.0.1:${flipPort}`, FLIP_SERVICE_KEY: KEY,
    TELEGRAM_API_BASE: `http://127.0.0.1:${tgPort}`,
  });
  const bot = buildServer(cfg);
  servers.push(bot);
  base = `http://127.0.0.1:${await listen(bot)}`;
});
afterAll(() => servers.forEach((s) => s.close()));

describe('flip telegram bot', () => {
  it('rejects webhook calls without the secret and ignores group chats', async () => {
    expect(await hook(msg('/start'), 'nope')).toBe(401);
    const n = tgCalls.length;
    expect(await hook({ message: { chat: { id: -1, type: 'group' }, from: user, text: '/start' } })).toBe(200);
    expect(tgCalls.length).toBe(n);
  });

  it('welcomes with an Open flip button, and opens a shared round', async () => {
    live = [{ id: 'x' }, { id: 'y' }];
    await hook(msg('/start r_11111111-2222-3333-4444-555555555555'));
    const m = last();
    expect(m.text).toContain('Welcome to <b>flip.</b>, Abel');
    expect(m.text).toContain('2 rounds are live');
    expect(m.reply_markup.inline_keyboard[0][0]).toEqual({ text: '🎯 Open this round', web_app: { url: 'https://app.flip.test/?path=%2Fround%2F11111111-2222-3333-4444-555555555555' } });
    expect(m.reply_markup.inline_keyboard[1][0]).toEqual({ text: '🔥 Open flip', web_app: { url: 'https://app.flip.test/' } });
    // every bot call tells the API it saw this chat, with the service key
    expect(flipCalls.find((c) => c.path === '/v1/internal/telegram/seen')).toMatchObject({ key: KEY, body: { telegramUserId: 501, chatId: 501 } });
  });

  it('speaks Amharic to Amharic Telegram users and escapes names', async () => {
    await hook(msg('/start', { id: 502, first_name: '<b>Sara</b>', language_code: 'am' }));
    expect(last().text).toContain('እንኳን ወደ');
    expect(last().text).toContain('&lt;b&gt;Sara&lt;/b&gt;');
  });

  it('lists live rounds with a bid button each', async () => {
    live = [{
      id: 'r1', mode: 'paid', currentPriceSantim: 4000, secondsLeft: 90000, bidCount: 12, progressPct: 3,
      product: { name: 'Tecno Spark 30', retailSantim: 1500000 }, merchant: { businessName: 'Bole Electronics' },
    }];
    await hook(msg('/rounds'));
    expect(last().text).toContain('<b>Tecno Spark 30</b> · Bole Electronics · worth ETB 15,000');
    expect(last().text).toContain('ETB 40 a bid · 12 bids · 1d 1h left');
    expect(last().reply_markup.inline_keyboard[0][0].web_app.url).toBe('https://app.flip.test/?path=%2Fround%2Fr1');
    live = [];
    await hook({ callback_query: { id: 'q1', from: user, data: 'rounds', message: { chat: { id: 501 } } } });
    expect(last('answerCallbackQuery')).toEqual({ callback_query_id: 'q1' });
    expect(last().text).toContain('No live rounds');
  });

  it('saves only the sender’s own Ethiopian number', async () => {
    await hook({ message: { chat: { id: 501, type: 'private' }, from: user, contact: { user_id: 999, phone_number: '251911000111' } } });
    expect(last().text).toContain('your own number');
    await hook({ message: { chat: { id: 501, type: 'private' }, from: user, contact: { user_id: 501, phone_number: '14155550000' } } });
    expect(last().text).toContain('Ethiopian mobile numbers');
    await hook({ message: { chat: { id: 501, type: 'private' }, from: user, contact: { user_id: 501, phone_number: '251911000111' } } });
    expect(last()).toMatchObject({ text: expect.stringContaining('Your number is saved'), reply_markup: { remove_keyboard: true } });
    expect(flipCalls.filter((c) => c.path === '/v1/internal/telegram/contact').at(-1)!.body).toEqual({ telegramUserId: 501, chatId: 501, phone: '251911000111' });
  });

  it('/start code asks for the phone number with a share-contact button', async () => {
    const n = tgCalls.length;
    await hook(msg('/start code'));
    expect(sentSince(n)).toEqual([{
      chat_id: 501,
      text: 'To get your flip sign-in code, share your phone number with the button below.',
      reply_markup: { keyboard: [[{ text: '📱 Share my phone number', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
    }]);
    await hook(msg('/start code', { id: 503, first_name: 'Hana', language_code: 'am' }));
    expect(last()).toMatchObject({ chat_id: 503, text: expect.stringContaining('የflip መግቢያ ኮድዎን'), reply_markup: { keyboard: [[{ text: '📱 ስልክ ቁጥሬን አጋራ', request_contact: true }]] } });
  });

  it('sends the waiting sign-in code from the API after the thanks, and nothing extra without one', async () => {
    let n = tgCalls.length;
    await share();
    expect(sentSince(n)).toEqual([expect.objectContaining({ text: expect.stringContaining('Your number is saved'), reply_markup: { remove_keyboard: true } })]);

    contactCode = 'Your flip code is 042917. Do not share it with anyone.';
    n = tgCalls.length;
    await share();
    const [thanks, code, ...more] = sentSince(n);
    expect(thanks).toMatchObject({ chat_id: 501, text: expect.stringContaining('Your number is saved'), reply_markup: { remove_keyboard: true } });
    expect(code).toMatchObject({ chat_id: 501, text: 'Your flip code is 042917. Do not share it with anyone.' });
    expect(more).toEqual([]);

    // Amharic comes ready-made from the API too, and is sent as-is
    contactCode = 'የflip ማረጋገጫ ኮድዎ 042917 ነው። ለማንም አያጋሩ።';
    await share();
    expect(last().text).toBe('የflip ማረጋገጫ ኮድዎ 042917 ነው። ለማንም አያጋሩ።');

    contactCode = '';
    n = tgCalls.length;
    await share();
    expect(sentSince(n)).toEqual([expect.objectContaining({ text: expect.stringContaining('Your number is saved') })]);
    contactCode = undefined;
  });

  it('apologises when the API cannot save a shared contact', async () => {
    contactFails = true;
    const n = tgCalls.length;
    await share();
    expect(sentSince(n)).toEqual([expect.objectContaining({ chat_id: 501, text: 'Something went wrong on our side. Please try again in a minute.' })]);
    contactFails = false;
  });

  it('toggles alerts, or asks to sign in first', async () => {
    await hook(msg('/alerts'));
    expect(last().text).toContain('Alerts are off');
    await hook(msg('/alerts'));
    expect(last().text).toContain('Alerts are on');
    linked = false;
    await hook(msg('/alerts'));
    expect(last().text).toContain('sign in first');
    linked = true;
  });

  it('delivers alerts from the API with a Mini App button, only with the service key', async () => {
    const post = (b: unknown, key = KEY) => fetch(`${base}/v1/notify`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-service-key': key }, body: JSON.stringify(b) });
    expect((await post({ chatId: '501', text: 'hi' }, 'bad')).status).toBe(401);
    expect((await post({ chatId: 501, text: 'hi' })).status).toBe(400);
    const r = await post({ chatId: '501', text: 'You won <Tecno> with ETB 4!', button: { text: '🏆 Collect my prize', path: '/round/r1/result' } });
    expect(r.status).toBe(200);
    expect(last()).toMatchObject({
      chat_id: '501',
      text: 'You won &lt;Tecno&gt; with ETB 4!',
      reply_markup: { inline_keyboard: [[{ text: '🏆 Collect my prize', web_app: { url: 'https://app.flip.test/?path=%2Fround%2Fr1%2Fresult' } }]] },
    });
  });

  it('answers the health check', async () => {
    expect(await (await fetch(`${base}/health`)).json()).toEqual({ ok: true, bot: 'flip_test_bot' });
  });
});
