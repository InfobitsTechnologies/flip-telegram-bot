/**
 * One-off setup against the real Bot API: webhook, command list, menu button, descriptions.
 * Run after deploying: `npm run setup` (needs PUBLIC_URL and the bot token in the environment).
 */
import { loadConfig } from './config';
import { Telegram } from './telegram';

async function main() {
  const cfg = loadConfig();
  if (!cfg.publicUrl.startsWith('https://')) throw new Error('PUBLIC_URL must be the HTTPS address of this service');
  const tg = new Telegram(cfg);
  const steps: [string, Record<string, unknown>][] = [
    ['setWebhook', { url: `${cfg.publicUrl}/telegram/webhook`, secret_token: cfg.webhookSecret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true }],
    ['setMyCommands', { commands: [
      { command: 'start', description: 'Open flip' },
      { command: 'rounds', description: 'Live rounds' },
      { command: 'alerts', description: 'Turn alerts on or off' },
      { command: 'help', description: 'How flip works' },
    ] }],
    ['setMyCommands', { language_code: 'am', commands: [
      { command: 'start', description: 'flip ክፈት' },
      { command: 'rounds', description: 'የቀጥታ ዙሮች' },
      { command: 'alerts', description: 'ማሳወቂያ አብራ/አጥፋ' },
      { command: 'help', description: 'flip እንዴት ይሰራል' },
    ] }],
    ['setChatMenuButton', { menu_button: { type: 'web_app', text: 'Open flip', web_app: { url: `${cfg.appWebUrl}/` } } }],
    ['setMyShortDescription', { short_description: 'Lowest unique bid wins. Win phones and more from shops in Addis.' }],
    ['setMyDescription', { description: 'flip. is a lowest-unique-bid marketplace. Pick a prize, bid any whole-birr amount, and the lowest amount nobody else picked wins.' }],
  ];
  for (const [method, body] of steps) {
    const r = await tg.call(method, body);
    console.log(`${r.ok ? '✓' : '✗'} ${method}${r.ok ? '' : `: ${r.description}`}`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
