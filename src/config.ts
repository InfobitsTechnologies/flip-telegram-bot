export interface Config {
  botToken: string;
  botUsername: string;
  appShortName: string;
  webhookSecret: string;
  publicUrl: string;
  appWebUrl: string;
  flipApiUrl: string;
  serviceKey: string;
  telegramApiBase: string;
  port: number;
}

const strip = (s: string) => s.replace(/\/$/, '');

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`${k} must be set (see .env.example)`);
    return v;
  };
  return {
    botToken: need('TELEGRAM_BOT_TOKEN'),
    botUsername: (env.TELEGRAM_BOT_USERNAME ?? 'flip_bot').replace(/^@/, ''),
    appShortName: env.TELEGRAM_APP_SHORT_NAME ?? 'app',
    webhookSecret: need('TELEGRAM_WEBHOOK_SECRET'),
    publicUrl: strip(env.PUBLIC_URL ?? ''),
    appWebUrl: strip(need('APP_WEB_URL')),
    flipApiUrl: strip(need('FLIP_API_URL')),
    serviceKey: need('FLIP_SERVICE_KEY'),
    telegramApiBase: strip(env.TELEGRAM_API_BASE ?? 'https://api.telegram.org'),
    port: Number(env.PORT ?? 8090),
  };
}
