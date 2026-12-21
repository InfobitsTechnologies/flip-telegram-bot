# flip-telegram-bot

The Telegram side of **flip.**, the lowest-unique-bid marketplace. People use the
same flip app inside Telegram as a **Mini App**; this small service is the bot around it.

## What it does

| In Telegram | What happens |
|---|---|
| `/start` | Welcome message (English or Amharic), with **Open flip**, **Live rounds** and **How it works** buttons |
| `/start r_<roundId>` | Same, plus **Open this round** (used by shared round links) |
| `/start code` | Asks the person to share their phone number (**Share my phone number** button), used by the website's sign-in link when the code could not be sent |
| `/rounds` | Up to 5 live rounds, each with a **Bid on …** button |
| `/alerts` | Turns flip alerts in Telegram on or off |
| `/help` | How flip works, and a button to Help |
| Share phone (from the Mini App or `/start code`) | Saves the person's **own** Ethiopian number so the Mini App can sign them in without an SMS code. If a website sign-in for that number is waiting, the flip API returns the code message and the bot sends it in the chat |
| Alerts from the flip API | "You won", "#2 in line", "1 hour left", refunds… each with a button into the right screen |

Buttons open the flip web app at `APP_WEB_URL/?path=/round/<id>`; the app moves `path` into its own route.

## How it fits together

```
Telegram ──webhook──▶ flip-telegram-bot ──service key──▶ flip API (/v1/internal/telegram/*, /v1/rounds)
   ▲                         ▲
   │ Mini App (flip web app) │ POST /v1/notify (service key)  ◀── flip API alerts
   └── signs in with Telegram initData ──▶ flip API /v1/auth/telegram
```

* The bot never touches the database. It calls the flip API with a shared `FLIP_SERVICE_KEY`.
* Mini App sign-in is checked by the **flip API** (it needs the bot token to verify Telegram's signature).

## Set up

1. **@BotFather**: `/newbot` → name and username. Keep the token secret (server `.env` only; never in chat or git).
   Then `/newapp` → pick the bot → short name `app` → Web App URL = your `APP_WEB_URL`.
2. Copy `.env.example` to `.env` (same folder) and fill it in; `pnpm start` and `pnpm setup` read it automatically. Use the **same** service key in the flip API:
   flip API env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_SERVICE_KEY`, `TELEGRAM_BOT_SERVICE_URL` (this service's URL).
3. Run: `pnpm install && pnpm build && pnpm start` (or `docker build -t flip-telegram-bot . && docker run --env-file .env -p 8090:8090 flip-telegram-bot`).
4. Once it is reachable over HTTPS at `PUBLIC_URL`: `pnpm setup`. That registers the webhook (with the secret),
   the command lists in English and Amharic, the **Open flip** menu button, and the bot descriptions.

## Endpoints

* `POST /telegram/webhook`: Telegram updates. Checked with `X-Telegram-Bot-Api-Secret-Token`.
* `POST /v1/notify`: `{ chatId, text, button?: { text, path } }` from the flip API. Checked with `X-Service-Key`.
* `GET /health`

## Tests

`pnpm test` runs the bot against a fake Telegram and a fake flip API (no network needed).
