import { Config } from './config';
import { Flip, LiveRound } from './flip';
import { Button, esc, Telegram } from './telegram';

type Lang = 'en' | 'am';
interface From {
  id: number;
  first_name?: string;
  language_code?: string;
}

const birr = (santim: number) => `ETB ${Math.round(santim / 100).toLocaleString('en-US')}`;
const left = (s: number) => {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Bot copy in English and Amharic (machine-assisted Amharic: have a native speaker review). */
const T = {
  open: { en: '🔥 Open flip', am: '🔥 flip ክፈት' },
  openRound: { en: '🎯 Open this round', am: '🎯 ይህን ዙር ክፈት' },
  liveRounds: { en: '📋 Live rounds', am: '📋 የቀጥታ ዙሮች' },
  how: { en: '❓ How it works', am: '❓ እንዴት ይሰራል' },
  welcome: {
    en: (name: string, live: number) =>
      [
        `👋 Welcome to <b>flip.</b>${name ? `, ${esc(name)}` : ''}`,
        '',
        'Win phones, earbuds and more from shops in Addis.',
        '1. Pick a prize.',
        '2. Bid any amount from ETB 1, like 37 or 1.02.',
        '3. The <b>lowest amount nobody else picked</b> wins.',
        '',
        live ? `🔴 ${live} round${live === 1 ? ' is' : 's are'} live right now.` : 'New rounds start soon.',
      ].join('\n'),
    am: (name: string, live: number) =>
      [
        `👋 እንኳን ወደ <b>flip.</b> በደህና መጡ${name ? `፣ ${esc(name)}` : ''}`,
        '',
        'ከአዲስ አበባ ሱቆች ስልኮችን እና ሌሎችንም ያሸንፉ።',
        '1. ሽልማት ይምረጡ።',
        '2. ከ1 ብር ጀምሮ ማንኛውንም መጠን ይጫረቱ፣ ለምሳሌ 37 ወይም 1.02።',
        '3. <b>ማንም ያልመረጠው ዝቅተኛው መጠን</b> ያሸንፋል።',
        '',
        live ? `🔴 አሁን ${live} ዙር${live === 1 ? '' : 'ዎች'} በቀጥታ ላይ ናቸው።` : 'አዲስ ዙሮች በቅርቡ ይጀምራሉ።',
      ].join('\n'),
  },
  noLive: { en: 'No live rounds right now. We will tell you when the next one starts.', am: 'አሁን የቀጥታ ዙር የለም። ቀጣዩ ሲጀምር እናሳውቅዎታለን።' },
  seeUpcoming: { en: 'See upcoming rounds', am: 'የሚመጡ ዙሮችን ይመልከቱ' },
  liveNow: { en: '🔴 <b>Live now</b>', am: '🔴 <b>አሁን በቀጥታ</b>' },
  bidOn: { en: 'Bid on', am: 'ይጫረቱ፦' },
  help: {
    en: [
      '<b>How flip works</b>',
      '• Bid any amount from ETB 1, with up to two decimals, like ETB 37 or ETB 1.02. Each bid costs a small fee.',
      '• Nobody is told how a bid stands until the round closes.',
      '• When the round closes, the lowest amount that only one person picked wins the prize.',
      '• The winner pays only the prize tax and collects it in the shop.',
      '• If a round does not reach its minimum, every bid is refunded.',
      '',
      '/rounds: live rounds · /alerts: alerts on or off',
    ].join('\n'),
    am: [
      '<b>flip እንዴት ይሰራል</b>',
      '• ከ1 ብር ጀምሮ ማንኛውንም መጠን ይጫረቱ፣ ለምሳሌ 37 ብር ወይም 1.02 ብር። እያንዳንዱ ጨረታ አነስተኛ ክፍያ አለው።',
      '• ዙሩ እስኪዘጋ ድረስ ጨረታዎ ያለበት ሁኔታ ለማንም አይነገርም።',
      '• ዙሩ ሲዘጋ አንድ ሰው ብቻ የመረጠው ዝቅተኛው መጠን ሽልማቱን ያሸንፋል።',
      '• አሸናፊው የሽልማቱን ታክስ ብቻ ከፍሎ በሱቁ ይወስዳል።',
      '• ዙሩ ዝቅተኛውን መጠን ካልደረሰ ሁሉም ጨረታ ይመለሳል።',
      '',
      '/rounds፦ የቀጥታ ዙሮች · /alerts፦ ማሳወቂያ አብራ/አጥፋ',
    ].join('\n'),
  },
  helpButton: { en: 'Help and support', am: 'እገዛ' },
  signInFirst: { en: 'Open flip and sign in first, then you can get alerts here.', am: 'መጀመሪያ flip ከፍተው ይግቡ፣ ከዚያ ማሳወቂያዎችን እዚህ ያገኛሉ።' },
  alertsOn: { en: '🔔 Alerts are on. You will hear about results, wins and refunds here.', am: '🔔 ማሳወቂያዎች በርተዋል።' },
  alertsOff: { en: '🔕 Alerts are off. Send /alerts to turn them back on.', am: '🔕 ማሳወቂያዎች ጠፍተዋል። ለማብራት /alerts ይላኩ።' },
  ownNumber: { en: 'Please share your own number with the button in flip.', am: 'እባክዎ የራስዎን ቁጥር በflip ውስጥ ባለው ቁልፍ ያጋሩ።' },
  ethiopianOnly: { en: 'flip works with Ethiopian mobile numbers (+251) only for now.', am: 'flip ለጊዜው በኢትዮጵያ ሞባይል ቁጥሮች (+251) ብቻ ይሰራል።' },
  thanks: { en: '✅ Thanks! Your number is saved. Go back to flip to continue.', am: '✅ እናመሰግናለን! ቁጥርዎ ተቀምጧል። ለመቀጠል ወደ flip ይመለሱ።' },
  askNumberForCode: {
    en: 'To get your flip sign-in code, share your phone number with the button below.',
    am: 'የflip መግቢያ ኮድዎን ለማግኘት ከታች ባለው ቁልፍ ስልክ ቁጥርዎን ያጋሩ።',
  },
  shareNumber: { en: '📱 Share my phone number', am: '📱 ስልክ ቁጥሬን አጋራ' },
  fallback: { en: 'Tap <b>Open flip</b> to see the rounds and bid. Commands: /rounds, /alerts, /help', am: 'ዙሮችን ለማየት እና ለመጫረት <b>flip ክፈት</b> ይንኩ። /rounds, /alerts, /help' },
  oops: { en: 'Something went wrong on our side. Please try again in a minute.', am: 'ችግር ተፈጥሯል። እባክዎ ከአንድ ደቂቃ በኋላ ይሞክሩ።' },
};

export class Bot {
  constructor(
    private readonly cfg: Config,
    private readonly tg: Telegram,
    private readonly flip: Flip,
  ) {}

  /** Web App URL the Mini App buttons open; the app moves ?path= into its own route. */
  appUrl(path = '') {
    return path ? `${this.cfg.appWebUrl}/?path=${encodeURIComponent(path)}` : `${this.cfg.appWebUrl}/`;
  }

  openButton(lang: Lang, path = '', text = T.open[lang]): Button {
    return { text, web_app: { url: this.appUrl(path) } };
  }

  private lang(from?: From): Lang {
    return from?.language_code === 'am' ? 'am' : 'en';
  }

  /** Handle one Telegram update. Never throws: a failure answers with a short apology. */
  async handle(update: any): Promise<void> {
    const cb = update?.callback_query;
    if (cb?.from && cb.message?.chat?.id) {
      await this.tg.call('answerCallbackQuery', { callback_query_id: cb.id });
      const lang = this.lang(cb.from);
      if (cb.data === 'rounds') return this.rounds(cb.message.chat.id, lang);
      if (cb.data === 'help') return this.help(cb.message.chat.id, lang);
      return;
    }
    const msg = update?.message;
    if (!msg?.from || msg.chat?.type !== 'private') return; // groups and channels are ignored
    const chatId = msg.chat.id as number;
    const from = msg.from as From;
    const lang = this.lang(from);
    try {
      await this.flip.seen(from.id, chatId).catch(() => null);
      if (msg.contact) return await this.contact(chatId, from, msg.contact, lang);
      const [cmd, arg] = String(msg.text ?? '').trim().split(/\s+/, 2);
      switch (cmd.replace(/@.*$/, '')) {
        case '/start':
          return await this.start(chatId, from, arg, lang);
        case '/rounds':
          return await this.rounds(chatId, lang);
        case '/help':
          return await this.help(chatId, lang);
        case '/alerts':
          return await this.alerts(chatId, from, lang);
        default:
          await this.tg.send(chatId, T.fallback[lang], [[this.openButton(lang)]]);
      }
    } catch (e) {
      console.warn(`[bot] update failed: ${(e as Error).message}`);
      await this.tg.send(chatId, T.oops[lang]);
    }
  }

  async start(chatId: number, from: From, arg: string | undefined, lang: Lang) {
    if (arg === 'code') return this.askNumberForCode(chatId, lang);
    const live = await this.flip.liveRounds().catch(() => [] as LiveRound[]);
    const buttons: Button[][] = [];
    const roundId = arg?.startsWith('r_') ? arg.slice(2) : null;
    if (roundId && UUID.test(roundId)) buttons.push([this.openButton(lang, `/round/${roundId}`, T.openRound[lang])]);
    buttons.push([this.openButton(lang)]);
    buttons.push([{ text: T.liveRounds[lang], callback_data: 'rounds' }, { text: T.how[lang], callback_data: 'help' }]);
    await this.tg.send(chatId, T.welcome[lang](from.first_name ?? '', live.length), buttons);
  }

  async rounds(chatId: number, lang: Lang) {
    const rows = (await this.flip.liveRounds().catch(() => [] as LiveRound[])).slice(0, 5);
    if (!rows.length) {
      await this.tg.send(chatId, T.noLive[lang], [[this.openButton(lang, '', T.seeUpcoming[lang])]]);
      return;
    }
    const lines = [T.liveNow[lang], ''];
    for (const r of rows) {
      lines.push(`<b>${esc(r.product.name)}</b> · ${esc(r.merchant.businessName)} · worth ${birr(r.product.retailSantim)}`);
      lines.push(`${r.mode === 'beta' ? 'Free bids' : `${birr(r.currentPriceSantim)} a bid`} · ${r.bidCount} bids · ${left(r.secondsLeft)} left`);
      lines.push('');
    }
    await this.tg.send(
      chatId,
      lines.join('\n').trim(),
      rows.map((r) => [this.openButton(lang, `/round/${r.id}`, `${T.bidOn[lang]} ${r.product.name}`.slice(0, 60))]),
    );
  }

  async help(chatId: number, lang: Lang) {
    await this.tg.send(chatId, T.help[lang], [[this.openButton(lang, '/help', T.helpButton[lang])]]);
  }

  async alerts(chatId: number, from: From, lang: Lang) {
    const r = await this.flip.toggleAlerts(from.id);
    if (!r.linked) await this.tg.send(chatId, T.signInFirst[lang], [[this.openButton(lang)]]);
    else await this.tg.send(chatId, r.notify ? T.alertsOn[lang] : T.alertsOff[lang]);
  }

  /**
   * /start code: the website could not send this person their sign-in code. The share button sends their
   * contact card to contact() below, which delivers the code.
   */
  async askNumberForCode(chatId: number, lang: Lang) {
    await this.tg.call('sendMessage', {
      chat_id: chatId,
      text: T.askNumberForCode[lang],
      reply_markup: { keyboard: [[{ text: T.shareNumber[lang], request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
    });
  }

  /** The Mini App's "Share my phone number", and the share button of /start code, send the person's contact card here. */
  async contact(chatId: number, from: From, contact: { user_id?: number; phone_number?: string }, lang: Lang) {
    // Only the sender's own card: Telegram sets user_id when you share your own contact.
    if (contact.user_id !== from.id || !contact.phone_number) {
      await this.tg.send(chatId, T.ownNumber[lang]);
      return;
    }
    const r = await this.flip.saveContact(from.id, chatId, contact.phone_number);
    if (!r.ok) {
      await this.tg.send(chatId, T.ethiopianOnly[lang]);
      return;
    }
    await this.tg.call('sendMessage', { chat_id: chatId, text: T.thanks[lang], reply_markup: { remove_keyboard: true } });
    // A sign-in for this number is waiting (asked for on the website): the API's ready-made code message
    // goes last, so it is the message the chat and its notification show.
    if (typeof r.code === 'string' && r.code.trim()) await this.tg.send(chatId, esc(r.code));
  }

  /** An alert from the flip API, with an optional button into the Mini App. */
  async notify(chatId: string, text: string, button?: { text: string; path: string }) {
    return this.tg.send(chatId, esc(text), button ? [[{ text: button.text, web_app: { url: this.appUrl(button.path) } }]] : undefined);
  }
}
